import type { Game } from '../../game/game.ts'
import { BOX_OPEN } from '../../game/situation.ts'
import type { Controls } from '../parts.ts'
import { addButton, addCopy, addText, createBox } from './box.ts'
import type { Summary } from './meter.ts'
import type { Watch } from './performance.ts'

/** The largest town and army of the game, by the sea. */
export const SPEED_MISSION = 25
/** Ticks: a station settles down, then it is measured. 40 are a second. */
const [SETTLES, HOLDS] = [50, 200]
const STATION = SETTLES + HOLDS
/** The card answers some pictures late. */
const LATE = 20

/** Cells, and steps of a circle. */
const [CELL, CIRCLE] = [512, 2048]
/** `object.class`, and models of people. */
const PERSON = 1
const [WARRIOR, FIREWARRIOR] = [3, 6]
/** Spells by the numbers of the rules. */
const [LIGHTNING, TORNADO, FIRESTORM, EARTHQUAKE, VOLCANO] = [3, 4, 8, 14, 16]
/** Action of the original's key for a higher view, and command for its camera. */
const HIGHER = 0x2b
/** Bits of `input_lock_owners`: a flight of the camera. */
const FLIES = 0xc0
/** The opening of the mission is over after so many ticks without a box or a flight. */
const [QUIET, TOO_LONG] = [30, 4000]
/** Milliseconds from turn to turn. */
const TURN = 83

const HOME = [0, 118, 0] as const
const COAST = [14, 118, 256] as const
const FIELD = [6, 122, 0] as const

interface Station {
  name: string
  /** Where the camera stands: cells of the map, and its angle. */
  at: readonly [x: number, y: number, angle: number]
  begin?(test: SpeedTest): void
  /** With every tick. */
  move?(game: Game): void
}

const STATIONS: Station[] = [
  { name: 'Village', at: HOME },
  { name: 'Coast', at: COAST },
  {
    name: 'Flight',
    at: HOME,
    move({ player }) {
      player.camera_angle = (player.camera_angle + 10) % CIRCLE
      player.camera_x += Math.round(120 * Math.sin((player.camera_angle * Math.PI) / 1024))
      player.camera_y += Math.round(120 * Math.cos((player.camera_angle * Math.PI) / 1024))
    },
  },
  {
    name: 'Battle',
    at: FIELD,
    begin(test) {
      for (let i = 0; i < 80; i++) {
        const [x, y] = [FIELD[0] + (i % 16) * 0.5 - 4, FIELD[1] + (i >> 4) * 0.8 - 2]
        test.create(WARRIOR, 0, x, y)
        test.create(WARRIOR, 1, x, y + 0.4)
        test.create(FIREWARRIOR, 0, x + 0.2, y + 4)
        test.create(FIREWARRIOR, 1, x + 0.2, y - 4)
      }
    },
  },
  {
    name: 'Fire',
    at: HOME,
    begin(test) {
      const [x, y] = HOME
      test.cast(FIRESTORM, x, y + 4)
      test.cast(FIRESTORM, x - 4, y + 7)
      test.cast(VOLCANO, x + 4, y + 9)
      test.cast(EARTHQUAKE, x - 2, y + 5)
      test.cast(TORNADO, x + 2, y + 3)
      for (let i = 0; i < 5; i++) test.cast(LIGHTNING, x - 4 + 2 * i, y + 6)
    },
  },
  { name: 'High view', at: HOME, begin: ({ game }) => game.action(HIGHER) },
]

/** What tools read. Times are milliseconds. */
export interface SpeedResult {
  version: string
  about: string
  card: string
  software: boolean
  webgpu: boolean
  width: number
  height: number
  /** Pictures per second of the screen, 0 if unknown. */
  screen: number
  /** Of the rules at the end. The same on every machine with this version. */
  checksum: string
  warnings: string[]
  stations: (Summary & {
    name: string
    /** Pictures per second that processor and card could make: an estimate. */
    possible: number
    calls: number
    triangles: number
    people: number
  })[]
}

/** The camera, as far as the hands tell it something. */
interface Moves {
  mission(): void
  turn(): void
}

/**
 * The same short game on every machine, in place of the player's hands. It counts ticks and not
 * time, so a slow machine plays the same game, only longer.
 */
export class SpeedTest implements Controls {
  /** It goes on without a player. */
  readonly away = false
  originalKeys = false
  edge = 'off' as const
  readonly ownKeys = { list: () => [], change: () => false, reset() {} }
  readonly fingers = false
  readonly game: Game
  private readonly camera: Moves
  private watch: Watch | undefined
  /** Memory of the rules for a place on the map. */
  private readonly place: number
  private readonly box = createBox()
  private readonly says = addText(this.box)
  private ticks = 0
  /** First picture of the station that is measured, and the first one after it. */
  private from = 0
  private to = 0
  private checksum = ''
  private readonly stations: SpeedResult['stations'] = []
  private readonly warnings = new Set<string>()

  constructor(game: Game, camera: Moves) {
    this.game = game
    this.camera = camera
    this.place = game.rules.allocate(8)
  }

  aim(): void {}

  /** Once the mission stands: play its opening, unseen, and close its message boxes. */
  open(): void {
    const { game } = this
    const { globals } = game
    let [quiet, time, turns] = [0, 0, 0]
    const controls = () => {
      if (globals.message_box_state === BOX_OPEN) game.pressBoxButton(0)
      else if (globals.input_lock_owners & FLIES) game.rules.call('skip_flyby')
    }
    for (let ticks = 0; quiet < QUIET; ticks++) {
      if (ticks === TOO_LONG) throw new Error('The opening of the mission does not end')
      time += game.tickLength
      const turn = time >= (turns + 1) * TURN
      if (turn) turns++
      game.tick({ turn, controls })
      const { message_box_state, input_lock_owners, world_view_step, draw_mode } = globals
      const busy = message_box_state || input_lock_owners || world_view_step || draw_mode
      quiet = busy ? 0 : quiet + 1
    }
  }

  begin(watch: Watch): void {
    this.watch = watch
    document.body.append(this.box)
    watch.measure(true)
    const hidden = 'The page was hidden or another window was in front'
    const warn = () => void (this.checksum || this.warnings.add(hidden))
    addEventListener('blur', warn)
    document.addEventListener('visibilitychange', warn)
  }

  mission(): void {
    this.camera.mission()
  }
  move(): void {}
  turn(): void {
    this.camera.turn()
  }

  /** Once in every tick, where the rules read their input. */
  deliver(): void {
    const { game, watch } = this
    if (!watch) return
    if (game.globals.message_box_state === BOX_OPEN) game.pressBoxButton(0)
    const number = Math.floor(this.ticks / STATION)
    const tick = this.ticks++ % STATION
    const station = STATIONS[number]
    // The pictures from the next one on
    if (tick === SETTLES) this.from = watch.meter.count
    if (tick === 0) {
      // Without this one, which prepares the next station
      this.to = watch.meter.count - 1
      if (number === STATIONS.length) this.checksum = checksum(game)
      if (number) watch.machine.count()
    }
    if (tick === LATE && number) this.note(STATIONS[number - 1]!.name)
    if (tick === LATE && number === STATIONS.length) this.finish()
    if (!station) return
    if (tick === 0) {
      this.says.textContent = `Speed test ${number + 1} of ${STATIONS.length}: ${station.name}`
      const [x, y, angle] = station.at
      this.point(x, y)
      game.rules.call('request_camera_focus', this.place, angle, 1)
      station.begin?.(this)
    }
    station.move?.(game)
  }

  create(model: number, tribe: number, x: number, y: number): void {
    this.point(x, y)
    this.game.rules.call('create_object', PERSON, model, tribe, this.place)
  }

  /** The effects of a spell, without a Shaman. */
  cast(spell: number, x: number, y: number): void {
    const { place } = this
    this.point(x, y)
    this.game.rules.call('create_spell_effects', spell, 1, place, place, place)
  }

  /** Writes a place into the memory of the rules, on the ground. */
  private point(x: number, y: number): void {
    const { place } = this
    const { rules } = this.game
    rules.data.setUint16(place, x * CELL, true)
    rules.data.setUint16(place + 2, y * CELL, true)
    const height = rules.call('calc_point_height', (x * CELL) & 0xffff, (y * CELL) & 0xffff)
    rules.data.setUint16(place + 4, height, true)
  }

  private note(name: string): void {
    const { meter, machine } = this.watch!
    const summary = meter.summary(this.from, this.to)
    const slowest = Math.max(summary.work.average, summary.card?.average ?? 0)
    const { calls, triangles, people } = machine
    this.stations.push({ ...summary, name, possible: 1000 / slowest, calls, triangles, people })
  }

  private finish(): void {
    const { box, says, watch } = this
    const { machine, meter } = watch!
    watch!.measure(false)
    if (machine.software) this.warnings.add('No graphics card: the processor drew all of this')
    const result: SpeedResult = {
      version: String(import.meta.env.VITE_VERSION),
      about: machine.about(),
      card: machine.card,
      software: machine.software,
      webgpu: machine.webgpu,
      ...machine.size,
      screen: meter.screen && 1000 / meter.screen,
      checksum: this.checksum,
      warnings: [...this.warnings],
      stations: this.stations,
    }
    const text = describe(result)
    says.textContent = text
    box.classList.add('scrolls')
    addCopy(box, () => text)
    addButton(box, 'Again', () => location.reload())
    addButton(box, 'Close', () => {
      const address = new URLSearchParams(location.search)
      address.delete('speedtest')
      location.search = String(address)
    })
    // For tools
    Object.assign(globalThis, { speedtest: result, speedtestText: text })
  }
}

/** A line of the table: its name, then numbers of so many letters. */
const COLUMNS = [7, 7, 7, 6, 6, 6]
const row = (name: string, ...cells: string[]) =>
  name.padEnd(10) + cells.map((cell, i) => cell.padStart(COLUMNS[i]!)).join('')
const digits = (number: number | undefined, places = 1) => number?.toFixed(places) ?? '-'

function describe(result: SpeedResult): string {
  const { stations, warnings, checksum: sum, screen, width, height, webgpu, card } = result
  const rhythm = screen ? `, screen ${Math.round(screen)} per second` : ''
  return [
    ...warnings.map(warning => `WARNING: ${warning}\n`),
    'Speed test',
    `${webgpu ? 'WebGPU' : 'WebGL 2'}: ${card}`,
    `${width} x ${height} pixels${rhythm}\n`,
    row('', 'per s', 'middle', '1 %', 'cpu', 'card', 'could'),
    ...stations.map(({ name, perSecond, middle, hundredth, work, card: drawn, possible }) =>
      row(
        name,
        ...[perSecond, middle, hundredth, work.average, drawn?.average].map(value => digits(value)),
        digits(possible, 0)
      )
    ),
    `
per s: pictures per second, never more than the screen has
middle, 1 %: ms between pictures, in the middle and in the worst 1 %
cpu, card: ms of processor and graphics card per picture
could: pictures per second if the screen were faster. An ESTIMATE from cpu and card alone${stations.some(station => station.card) ? '' : '. This browser does not tell the time of the card, so it counts only the cpu'}
`,
    `Checksum ${sum}, the same on every machine with this version\n`,
    result.about,
  ].join('\n')
}

/** Of everything that a saved game holds. */
function checksum(game: Game): string {
  const { address } = game.state
  const { bytes } = game.rules
  let sum = 0x811c9dc5
  for (let at = address, end = address + game.sizeOf('game_state'); at < end; at++) {
    sum = Math.imul(sum ^ bytes[at]!, 0x01000193)
  }
  return (sum >>> 0).toString(16).padStart(8, '0')
}
