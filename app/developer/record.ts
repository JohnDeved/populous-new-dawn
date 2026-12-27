import { showsDemo } from '../../game/demo.ts'
import type { Game } from '../../game/game.ts'
import { GAME_OPTIONS, NO_CAMPAIGN } from '../../game/situation.ts'
import type { Part } from '../parts.ts'
import {
  checksum,
  drawsLand,
  isPoint,
  type Moment,
  pack,
  type Recording,
  type Step,
  TOLD,
  TOLD_BITS,
} from './recording.ts'

/** Turns between two checksums. */
export const SUM_EVERY = 24
const CAMPAIGN_SIZE = 5016

/**
 * Writes down a game from the start of a mission. It stands between the page and the methods of
 * `Game`, so nobody else has to know of it. Create it after all others that hook the camera and
 * the rewards.
 */
export class Recorder {
  private readonly game: Game
  private readonly land: boolean
  private recording: Recording | undefined
  /** Another mission has begun. */
  private over = false
  private now: Moment = { tick: 0 }
  /** What a tick is in which nothing changes. */
  private rest = ''
  private readonly told = new Map<string, string>()
  /** `TOLD_BITS` after the last tick. */
  private bits: number[] = []
  private sinceTurn = 0
  private untilSum = SUM_EVERY
  /** The rules read their input: what is called now comes from the player. */
  private reads = false
  /** Inside of a call that is written down. */
  private busy = false

  /** `land`: what drawing the land changes is a part of the game, see `Recording`. */
  constructor(game: Game, land = drawsLand(game)) {
    this.game = game
    this.land = land
    const { rules } = game
    const { point, key, mouse, pressButton, order, action, tick, restore } = game
    const { call } = rules
    game.point = pointed => this.note(['point', pointed], () => point.call(game, pointed))
    game.key = (code, down, typed) =>
      this.note(['key', code, Number(down)], () => key.call(game, code, down, typed))
    game.mouse = (button, down) =>
      this.note(['mouse', button, Number(down)], () => mouse.call(game, button, down))
    game.pressButton = id => this.note(['button', id], () => pressButton.call(game, id))
    // These become calls of the rules, wherever they are made
    game.order = (...given) => this.reading(() => order.apply(game, given))
    game.action = (...given) => this.reading(() => action.apply(game, given))
    rules.call = (name, ...given) =>
      this.reads && !this.busy
        ? this.note(['call', name, ...given], () => call.call(rules, name, ...given))
        : call.call(rules, name, ...given)

    game.tick = (given = {}) => {
      this.readTold()
      this.now.during = []
      tick.call(game, {
        ...given,
        controls: () => this.reading(() => given.controls?.()),
      })
      this.finish(Boolean(given.turn))
    }
    game.restore = image => {
      this.stop()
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
        const { camera_x: x, camera_y: y, camera_angle: angle } = game.player
        Object.assign(before, { x, y, angle })
      },
      after: () => {
        const { camera_x, camera_y, camera_angle } = game.player
        const [x, y] = [short(camera_x - before.x), short(camera_y - before.y)]
        const angle = camera_angle - before.angle
        if (x || y || angle) this.now.hands = [x, y, angle]
      },
    })
    mod.hook('reward_flight_start_point', {
      after: ({ args: [place], result }) => {
        const { data } = rules
        const [x, y] = [data.getInt16(place!, true), data.getInt16(place! + 2, true)]
        ;(this.now.flights ??= []).push([x, y, Number(result)])
      },
    })
  }

  /** A mission stands in memory. */
  start(): void {
    const { game } = this
    const { state, globals, rules } = game
    this.now = { tick: 0 }
    this.rest = ''
    this.told.clear()
    this.bits = []
    this.sinceTurn = 0
    this.untilSum = SUM_EVERY
    this.recording = {
      mission: globals.level_number,
      start: state.game_flags & NO_CAMPAIGN ? 'single' : 'campaign',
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
    if (this.recording.start === 'single') return
    const at = rules.address('campaign_record')
    this.recording.campaign = Array.from(rules.bytes.subarray(at, at + CAMPAIGN_SIZE), byte =>
      byte.toString(16).padStart(2, '0')
    ).join('')
  }

  /** The recorded game ends here. */
  private stop(): void {
    if (this.over) return
    this.recording = this.result
    this.over = this.recording !== undefined
  }

  /**
   * The game so far. If something has reached the rules since the last tick, the sum at the end is
   * missing: the recording ends with that tick.
   */
  get result(): Recording | undefined {
    const { recording, game, now, over } = this
    // In the middle of a tick, for example when a won mission makes the rules start a level, there is no sum
    if (!recording || over || now.during || now.before?.some(step => !isPoint(step)))
      return recording
    const sums = recording.sums.filter(([ticks]) => ticks < recording.ticks)
    return { ...recording, sums: [...sums, [recording.ticks, checksum(game)]] }
  }

  private note<Result>(step: Step, action: () => Result): Result {
    if (this.busy) return action()
    const { now } = this
    if (now.during) now.during.push(step)
    else (now.before ??= []).push(step)
    this.busy = true
    try {
      return action()
    } finally {
      this.busy = false
    }
  }
  private reading(action: () => void): void {
    const { reads } = this
    this.reads = true
    try {
      action()
    } finally {
      this.reads = reads
    }
  }

  /** What the interface has written since the last tick. */
  private readTold(): void {
    const { rules } = this.game
    const steps: Step[] = []
    for (const [name, count] of TOLD) {
      const at = rules.address(name)
      const values = Array.from({ length: count }, (_, i) => rules.data.getInt32(at + 4 * i, true))
      const text = values.join()
      if (this.told.get(name) === text) continue
      this.told.set(name, text)
      steps.push(['set', name, ...values])
    }
    this.readBits().forEach((value, i) => {
      if (value !== this.bits[i]) steps.push(['bits', ...TOLD_BITS[i]!, value])
    })
    if (steps.length) this.now.before = [...steps, ...(this.now.before ?? [])]
  }

  private readBits(): number[] {
    const { globals } = this.game
    return TOLD_BITS.map(([name, mask]) => globals[name] & mask)
  }

  private finish(turn: boolean): void {
    const { now, recording } = this
    this.bits = this.readBits()
    this.now = { tick: now.tick + 1 }
    if (!recording || this.over) return
    recording.ticks++
    this.sinceTurn++
    const { before = [], during = [], hands, flights } = now
    const text = JSON.stringify([before, during])
    if (text !== this.rest || hands || flights) {
      recording.moments.push(
        JSON.parse(
          JSON.stringify({
            tick: now.tick,
            before: before.length ? before : undefined,
            during: during.length ? during : undefined,
            hands,
            flights,
          })
        ) as Moment
      )
    }
    this.rest = JSON.stringify([before.filter(isPoint), during.filter(isPoint)])
    if (!turn) return
    recording.turns.push(this.sinceTurn)
    this.sinceTurn = 0
    if (--this.untilSum) return
    this.untilSum = SUM_EVERY
    recording.sums.push([recording.ticks, checksum(this.game)])
  }
}

/** The short way around the map. */
const short = (way: number) => (way << 16) >> 16

/** `?record` in the address: a button that saves the first game since the page was loaded. */
export function createRecorder(game: Game): Part {
  const recorder = new Recorder(game)
  const button = document.createElement('button')
  button.textContent = 'Save recording'
  button.style.cssText = 'position: fixed; bottom: 0; right: 0; opacity: 0.6'
  button.addEventListener('click', async () => {
    button.blur() // the keys belong to the game
    const { result } = recorder
    if (!result) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([(await pack(result)) as BlobPart]))
    link.download = `mission-${result.mission}.gz`
    link.click()
    URL.revokeObjectURL(link.href)
  })
  document.body.append(button)
  return {
    // The camera stands in the rules only with the first picture, so this comes before any tick
    mission() {
      // Another mission begins with traces of the first one, and a recording does not hold them
      if (!recorder.result && !showsDemo(game)) recorder.start()
    },
  }
}
