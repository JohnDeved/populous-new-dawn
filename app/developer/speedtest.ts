import type { Game } from '../../game/game.ts'
import { BOX_OPEN } from '../../game/situation.ts'
import type { Controls, Moment, Picture } from '../parts.ts'
import { addButton, addCopy, addText, createBox } from './box.ts'
import { type Meter, PICTURES } from './meter.ts'
import type { Watch } from './performance.ts'
import { give } from './report.ts'
import {
  clockIsWrong,
  describe,
  fileOf,
  FORMAT,
  nameOf,
  pack,
  type Scene,
  type Slow,
  type SpeedResult,
  type Still,
  untimed,
} from './speedreport.ts'
import type { Hand, Station } from './stations.ts'

/** Ticks: a scene settles down, then it is measured. 40 are a second. */
const [SETTLES, HOLDS] = [60, 160]
/** Pictures until the card has answered for all of them. */
const LATE = 12
/** The slowest pictures that the report shows, with so many sections of each. */
const [SLOWEST, SECTIONS] = [6, 3]

/**
 * The still picture: milliseconds for one scene, the most rounds in it, groups before the first one, and
 * milliseconds that a group keeps the card busy with at most so many pairs of pictures. A pair, because parts
 * of 2D-HD take turns.
 */
const [LASTS, ROUNDS, WAKES, FILLS, PAIRS] = [2000, 12, 6, 16, 16]
/** Pictures without an answer of the card until a group counts as lost. */
const PATIENCE = 90
/** Pixels along the longer side, and quality, of the pictures in the report. */
const [WIDEST, QUALITY] = [1600, 0.85]

/** Cells. */
const CELL = 512
/** `object.class` of people. */
const PERSON = 1
/** Bits of `input_lock_owners`: a flight of the camera. */
const FLIES = 0xc0
/**
 * The opening of the mission is over after so many ticks without a box or a flight. Mission 25 fills the
 * world with 600 effects at first, and until they are gone there is no room for more people.
 */
const [QUIET, TOO_LONG] = [240, 4000]
/** Milliseconds from turn to turn. */
const TURN = 83
/** Seconds to 1/e of the way: how softly the free zoom follows. */
const SOFT = 0.09

/** Something in the world of Three.js. */
interface Thing {
  readonly name: string
  readonly visible: boolean
  readonly layers: { mask: number }
  readonly children: readonly Thing[]
}
type Renderer = NonNullable<ReturnType<Picture['inside']>>['renderer']

/** The camera, as far as the hands tell it something. */
interface Moves {
  mission(): void
  turn(): void
  readonly zoom: { go(target: number, pace: number): void }
}

interface Needs {
  game: Game
  camera: Moves
  picture: Picture
  stations: readonly Station[]
  /** Starts a mission. Over when it stands and all of it can be drawn. */
  play(mission: number): Promise<void>
  /** Takes one of the presets of the picture, with other values for some settings. All else is standard. */
  dress(preset: string, own: Record<string, unknown>): void
  /** The last lines of the console. */
  lines: readonly string[]
}

const frame = () => new Promise(requestAnimationFrame)

/**
 * The same short games on every machine, in place of the player's hands. It counts ticks and not
 * time, so a slow machine plays the same games, only longer.
 */
export class SpeedTest implements Controls, Hand {
  /** It goes on without a player. */
  readonly away = false
  originalKeys = false
  edge = 'off' as const
  readonly ownKeys = { list: () => [], change: () => false, reset() {} }
  readonly fingers = false
  readonly game: Game
  /** The game stands still, and only the test draws. */
  stands = false
  private readonly needs: Needs
  private watch: Watch | undefined
  /** Memory of the rules for a place on the map. */
  private readonly place: number
  private readonly box = createBox()
  private readonly says = addText(this.box)
  private station: Station
  private ticks = 0
  /** First picture that is measured, and the first one after them. */
  private from = 0
  private to = 0
  private checksum = ''
  /** The last tick of a scene. Not `over`: `Clocks` looks for methods of that name. */
  private last = Promise.withResolvers<void>()
  private moment: Moment | undefined
  private done = false
  private readonly scenes: Scene[] = []
  private readonly rows: string[] = []
  private readonly seen = new Map<string, Uint8Array<ArrayBuffer>>()
  private readonly warnings = new Set<string>()

  constructor(needs: Needs) {
    this.needs = needs
    this.game = needs.game
    this.station = needs.stations[0]!
    this.place = needs.game.rules.allocate(8)
  }

  aim(): void {}

  /** Once a mission stands: play its opening, unseen, and close its message boxes. */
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
    addButton(this.box, 'Stop', leave)
    watch.measure(true)
    const hidden = 'The page was hidden or another window was in front'
    const warn = () => void (this.done || this.warnings.add(hidden))
    addEventListener('blur', warn)
    document.addEventListener('visibilitychange', warn)
    const { innerWidth: width, innerHeight: height } = window
    addEventListener('resize', () => {
      if (innerWidth !== width || innerHeight !== height)
        this.warnings.add('The window has changed its size')
    })
  }

  mission(): void {
    this.needs.camera.mission()
  }
  move(): void {}
  turn(): void {
    this.needs.camera.turn()
  }
  /** After the picture, in every picture. */
  draw(moment: Moment): void {
    this.moment = moment
  }

  /** All scenes, one after the other. */
  async run(): Promise<void> {
    const { stations } = this.needs
    for (const [i, station] of stations.entries()) {
      this.says.textContent = `Speed test ${i + 1} of ${stations.length}: ${station.name}`
      await this.show(station)
    }
    this.finish()
  }

  private async show(station: Station): Promise<void> {
    const { needs, watch } = this
    const { meter, machine } = watch!
    this.station = station
    this.ticks = 0
    this.last = Promise.withResolvers()
    const start = performance.now()
    // On the last mission, because its files go with it
    needs.dress(station.look, station.set ?? {})
    await needs.picture.settled
    const dressed = performance.now()
    this.stands = false
    await needs.play(station.mission)
    const loaded = performance.now()
    // `deliver` counts its ticks
    await this.last.promise
    for (let i = 0; i < LATE; i++) await frame()
    const { from, to, checksum } = this
    const numbers = range(from, to)
    const live = meter.summary(from, to)
    const { calls, triangles } = machine
    machine.count()
    const { objects, people } = machine
    const slowest = slowestOf(meter, numbers)
    const passes = meter.passes(numbers)
    const sent = numbers.reduce((sum, number) => sum + meter.sent[number % PICTURES]!, 0)
    this.note(station.name, meter, numbers)
    const still = await this.still(Boolean(live.card))
    await this.photograph(station)
    const { memory } = performance as { memory?: { usedJSHeapSize: number } }
    this.scenes.push({
      name: station.name,
      about: station.about,
      mission: station.mission,
      look: station.look,
      ...(station.hour !== undefined && { hour: station.hour }),
      settings: needs.picture.about(),
      dressing: dressed - start,
      loading: loaded - dressed,
      live,
      passes,
      slowest,
      still,
      calls,
      triangles,
      sent: sent / numbers.length,
      objects,
      people,
      memory: {
        card: needs.picture.inside()!.renderer.info.memory.total,
        ...(memory && { page: memory.usedJSHeapSize }),
      },
      checksum,
    })
  }

  /** Once in every tick, where the rules read their input. */
  deliver(): void {
    const { game, watch, station } = this
    if (!watch || this.stands) return
    if (game.globals.message_box_state === BOX_OPEN) game.pressBoxButton(0)
    const tick = this.ticks++
    if (tick === 0) {
      const { player } = game
      const { at } = station
      if (at) {
        this.point(at[0], at[1])
        game.rules.call('request_camera_focus', this.place, at[2], 1)
      }
      const cell = (place: number) => (place & 0xffff) / CELL
      const [x, y] = at ?? [cell(player.camera_x), cell(player.camera_y)]
      station.begin?.(this, x, y)
    }
    if (station.look === '2D-HD') this.lead(tick)
    station.move?.(game)
    // The pictures from the next one on
    if (tick === SETTLES) this.from = watch.meter.count
    if (tick !== SETTLES + HOLDS) return
    this.to = watch.meter.count - 1
    this.checksum = sumOf(game)
    this.stands = true
    this.last.resolve()
  }

  /** The free zoom and the time of the day. Neither reaches the rules. */
  private lead(tick: number): void {
    const { needs, station } = this
    const { zoom = 0, hour = 9 } = station
    const target = typeof zoom === 'number' ? zoom : zoom(tick)
    needs.camera.zoom.go(target, tick && typeof zoom !== 'number' ? SOFT : 0)
    needs.picture.sky.runs = false
    needs.picture.sky.hour = hour
  }

  create(model: number, tribe: number, x: number, y: number): void {
    this.point(x, y)
    this.game.rules.call('create_object', PERSON, model, tribe, this.place)
  }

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

  /** The last picture once more, in a new moment without time. */
  private again(): void {
    const { meter } = this.watch!
    meter.skip()
    meter.begin(performance.now())
    this.needs.picture.draw!({ ...this.moment!, dt: 0 })
    meter.end()
  }

  /**
   * Draws the last picture again and again, in groups that keep the card busy. In turns all of it, and without
   * one of the things in the world. The first picture of a group only wakes the card up and counts for nothing.
   * `answered`: the card tells its time.
   */
  private async still(answered: boolean): Promise<Still> {
    const { watch, moment, needs } = this
    const { meter, machine } = watch!
    const { renderer, stage } = needs.picture.inside()!
    // The camera of the last picture is written over by the next one
    this.moment = { ...moment!, camera: { ...moment!.camera }, screen: { ...moment!.screen } }
    const isQuick = machine.software
    /** Pictures in a group. */
    let many = 2
    const things = answered ? thingsIn(stage as { scene: Thing }) : new Map<string, Thing[]>()
    /** Numbers of the pictures of each group, by what was missing. The first has all. */
    const groups = new Map<string, number[][]>([
      ['', []],
      ...[...things.keys()].map(name => [name, []] as [string, number[][]]),
    ])

    const group = async (hidden: readonly Thing[]): Promise<number[]> => {
      await frame()
      const masks = hidden.map(({ layers }) => layers.mask)
      for (const { layers } of hidden) layers.mask = 0
      const from = meter.count + (isQuick ? 0 : 1)
      try {
        for (let i = isQuick ? 1 : 0; i <= many; i++) this.again()
      } finally {
        hidden.forEach(({ layers }, i) => void (layers.mask = masks[i]!))
      }
      const { count: to } = meter
      await answers(renderer, meter, to - 1, watch!.cardAnswers === false)
      return range(from, to)
    }

    const costOf = (numbers: readonly number[]) =>
      numbers.reduce((sum, number) => sum + Math.max(meter.card[number % PICTURES]!, 0), 0)
    // The live time says too much where the card has little to do, so each group sets the size of the next
    for (let i = 0; i < (isQuick ? 0 : WAKES); i++) {
      const numbers = await group([])
      const one = costOf(numbers) / numbers.length || FILLS / 2
      many = 2 * Math.min(Math.max(Math.round(FILLS / 2 / one), 1), PAIRS)
    }
    const end = performance.now() + LASTS
    for (let round = 0; round < ROUNDS; round++) {
      for (const [name, found] of groups) found.push(await group(things.get(name) ?? []))
      if (isQuick || performance.now() > end) break
    }

    /** Other programs only add time, so the quicker half of the groups counts. */
    const quiet = (all: readonly number[][]) =>
      all
        .toSorted((a, b) => costOf(a) - costOf(b))
        .slice(0, Math.ceil(all.length / 2))
        .flat()
    const priceOf = (all: readonly number[][]) => {
      const numbers = quiet(all)
      return costOf(numbers) / numbers.length
    }
    const whole = groups.get('')!
    const numbers = quiet(whole)
    const card = priceOf(whole)
    const half = (odd: number) => whole.filter((_, i) => i % 2 === odd)
    return {
      pictures: numbers.length,
      work:
        numbers.reduce((sum, number) => sum + meter.work[number % PICTURES]!, 0) / numbers.length,
      ...(answered && { card }),
      ...(answered && whole.length > 1 && { noise: Math.abs(priceOf(half(0)) - priceOf(half(1))) }),
      passes: meter.passes(numbers),
      without: [...things.keys()]
        .map(name => ({ name, saves: card - priceOf(groups.get(name)!) }))
        .toSorted((a, b) => b.saves - a.saves),
    }
  }

  /** What the scene looks like. */
  private async photograph(station: Station): Promise<void> {
    try {
      this.again()
      // At once: later the browser has another picture there, or none
      const bitmap = await createImageBitmap(this.needs.picture.inside()!.renderer.domElement)
      const part = Math.min(WIDEST / Math.max(bitmap.width, bitmap.height), 1)
      const canvas = new OffscreenCanvas(bitmap.width * part, bitmap.height * part)
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const file = await canvas.convertToBlob({ type: 'image/jpeg', quality: QUALITY })
      this.seen.set(fileOf(station), new Uint8Array(await file.arrayBuffer()))
    } catch (error) {
      this.game.complain(error, 'speed test')
    }
  }

  /** Rows for `pictures.csv`. Sections get their numbers one by one, so later rows can be longer. */
  private note(name: string, meter: Meter, numbers: readonly number[]): void {
    const start = meter.time[numbers[0]! % PICTURES]!
    for (const number of numbers) {
      const at = number % PICTURES
      this.rows.push(
        [
          name,
          (meter.time[at]! - start).toFixed(1),
          meter.gap[at]!.toFixed(2),
          DUE[meter.due[at]!],
          meter.work[at]!.toFixed(2),
          meter.card[at]! < 0 ? '' : meter.card[at]!.toFixed(3),
          meter.sent[at],
          ...meter.names.map((_, section) => Number(meter.part(number, section).toFixed(2))),
        ].join(',')
      )
    }
  }

  private finish(): void {
    const { box, says, watch, rows, seen } = this
    const { machine, meter } = watch!
    this.done = true
    // The game goes on behind the table, also for tools/speed.ts, which reads back a picture
    this.stands = false
    watch!.measure(false)
    if (machine.software) this.warnings.add('No graphics card: the processor drew all of this')
    const isWrong = this.scenes.some(clockIsWrong)
    if (isWrong)
      this.warnings.add('The clock of the card is wrong in this browser, so its times are left out')
    const scenes = isWrong ? this.scenes.map(untimed) : this.scenes
    const result: SpeedResult = {
      format: FORMAT,
      version: String(import.meta.env.VITE_VERSION),
      date: new Date().toISOString(),
      about: machine.about(),
      card: machine.card,
      software: machine.software,
      webgpu: machine.webgpu,
      ...machine.size,
      screen: meter.screen && 1000 / meter.screen,
      timed: scenes.some(({ live }) => live.card),
      warnings: [...this.warnings],
      scenes,
      console: this.needs.lines,
    }
    const head = [
      'scene',
      'at ms',
      'gap ms',
      'due',
      'cpu ms',
      isWrong ? 'card ms (wrong)' : 'card ms',
      'bytes sent',
      ...meter.names,
    ]
    const file = pack(result, [head.map(name => name.replaceAll(',', '')).join(','), ...rows], seen)
    const text = describe(result)
    says.textContent = `${text}\n\nThe report has all details, every picture's times and a picture of each scene.`
    box.classList.add('scrolls')
    box.querySelector('nav')!.replaceChildren()
    addButton(box, 'Save the report', () => give(nameOf(result), file))
    addCopy(box, () => text)
    addButton(box, 'Again', () => location.reload())
    addButton(box, 'Close', leave)
    // For tools
    Object.assign(globalThis, { speedtest: result, speedtestText: text, speedtestFile: file })
  }
}

/** In words what `Meter.due` says. */
const DUE = ['', 'tick', 'turn'] as const

function leave(): void {
  const address = new URLSearchParams(location.search)
  address.delete('speedtest')
  location.search = String(address)
}

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i)

/** Until the card has told how long this picture took, or does not. */
async function answers(renderer: Renderer, meter: Meter, number: number, isMute: boolean) {
  if (isMute) return
  // Three.js would only ask with the next picture of the browser
  ;(renderer.backend as unknown as { resolveTimestamps(): void }).resolveTimestamps()
  for (let i = 0; i < PATIENCE && meter.card[number % PICTURES]! < 0; i++) await frame()
}

/** What stands in the world and has a name, and now shows. */
function thingsIn({ scene }: { scene: Thing }): Map<string, Thing[]> {
  const found = new Map<string, Thing[]>()
  for (const thing of scene.children) {
    if (!thing.visible || !thing.name) continue
    const meshes = 'isGroup' in thing ? thing.children : [thing]
    if (meshes.length) found.set(thing.name, [...(found.get(thing.name) ?? []), ...meshes])
  }
  return found
}

function slowestOf(meter: Meter, numbers: readonly number[]): Slow[] {
  const start = meter.time[numbers[0]! % PICTURES]!
  return numbers
    .toSorted((a, b) => meter.gap[b % PICTURES]! - meter.gap[a % PICTURES]!)
    .slice(0, SLOWEST)
    .map(number => {
      const at = number % PICTURES
      const card = meter.card[at]!
      return {
        at: meter.time[at]! - start,
        gap: meter.gap[at]!,
        due: DUE[meter.due[at]!] || '-',
        work: meter.work[at]!,
        ...(card >= 0 && { card }),
        sections: meter.names
          .map((name, section) => ({ name, time: meter.part(number, section) }))
          .toSorted((a, b) => b.time - a.time)
          .slice(0, SECTIONS),
      }
    })
}

/** Objects that the rules have room for. */
const OBJECTS = 2000
/**
 * What tells nothing about the game: a stamp that counts on from mission to mission, notes about drawing, and
 * the picture, which some effects take over from what was in their record before.
 */
const UNTOLD = new Set(['visit_stamp', 'render_flags', 'sprite'])

/**
 * One number for the game that was played: its random number, and all objects that live. Not all of the memory
 * as in recording.ts, because what a scene leaves behind in unused records is still there in the next one.
 */
function sumOf(game: Game): string {
  const { rules, state } = game
  const { bytes } = rules
  const { fields, size } = rules.description.records.object!
  const starts = fields.map(([at]) => at)
  const kind = fields.find(([, , name]) => name === 'class')![0]
  const told = Array.from({ length: size }, (_, at) => {
    const field = fields[starts.findLastIndex(start => start <= at)]
    return !field || !UNTOLD.has(field[2])
  })
  let sum = state.random
  for (let at = state.objects, i = 0; i < OBJECTS; i++, at += size) {
    if (!bytes[at + kind]) continue
    for (let k = 0; k < size; k++) if (told[k]) sum = Math.imul(sum ^ bytes[at + k]!, 0x01000193)
  }
  return (sum >>> 0).toString(16).padStart(8, '0')
}
