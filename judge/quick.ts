/**
 * Quick hands for scripts that play well. Unlike judge/person.ts they only click on what the
 * picture shows at that moment, without the pauses of a person.
 */
import { CameraMan } from '../app/controls/camera.ts'
import { BACK, type Drag, FORWARD, LEFT, RIGHT } from '../app/controls/hands.ts'
import { Recorder } from '../app/developer/record.ts'
import { TURN } from '../game/clock.ts'
import type { Game, Pointed } from '../game/game.ts'
import { MOUSE } from '../game/input.ts'
import type { Records } from '../game/names.ts'
import {
  BOX_OPEN,
  BUILDING_IN_HAND,
  LOCKED,
  SELECTED as PEOPLE,
  SPELL_IN_HAND,
  WON,
} from '../game/situation.ts'
import { apart, Eye, openFiles, type Place } from './eye.ts'
import { begin } from './replay.ts'

export type Thing = Pick<Records['object'], 'id' | 'x' | 'y'>
export type Someone = Records['person']

const [BRAVE, SHAMAN] = [2, 7]
const PERSON = 1
/** Scan codes. */
const KEY = {
  escape: 0x01,
  /** 1, the first group. The others follow. */
  group: 0x02,
  enter: 0x1c,
  ctrl: 0x1d,
  shift: 0x2a,
  shaman: 0x34,
  space: 0x39,
  north: 0x52,
  spells: 0xc7,
  buildings: 0xd2,
}
/** On the control panel: the portrait of the Shaman, and the row with a field for each kind of people. */
const [PORTRAIT, KINDS] = [
  { x: 47, y: 131 },
  { y: 165, from: -8, width: 16 },
]
/** Bit of `session_flags`: the building in hand does not fit there. */
const BLOCKED = 0x200000
const STEERING = [
  [FORWARD, 0xc8],
  [BACK, 0xd0],
  [RIGHT, 0xd1],
  [LEFT, 0xd3],
] as const
/** Bit of `level_flags_1`: the view opens or a tour of the script runs. */
const OPENS = 0x100
/** Bit of `selection_flags`. */
const IS_SELECTED = 0x80
/** Edges of the world in the picture, for the corners of a box. */
const [LEFT_EDGE, RIGHT_EDGE, TOP, BOTTOM] = [122, 637, 2, 477]
/** Pixels around the people in a box. */
const ROOM = 12
/** Something hangs if no turn comes for so many ticks. */
const TOO_LONG = 600

/** The middle of the map is cell 0, 0. */
export const cell = (x: number, y: number): Place => ({
  x: (x * 512) & 0xffff,
  y: (y * 512) & 0xffff,
})
/** The nearest first. */
export const near = <T extends Place>(things: T[], to: Place): T[] =>
  things.toSorted((a, b) => apart(a, to) - apart(b, to))

export class Quick {
  readonly game: Game
  readonly recorder: Recorder
  private readonly eye: Eye
  private readonly camera: CameraMan
  private events: (() => void)[] = []
  private pointed: Pointed = { screen: { x: 320, y: 240 } }
  /** Ticks since a turn, and that turn. */
  private ticks = 0
  private known = 0
  private time = 0
  private lastTurn: number | undefined
  private moves = 0
  /** Inside of what closes a box or ends a tour. */
  private busy = false

  private constructor(game: Game, eye: Eye) {
    this.game = game
    this.eye = eye
    this.camera = new CameraMan(game)
    // As in app/interface/interface.ts: a reward flies from where the picture shows it
    game.hooks.add('reward_flight_start_point', {
      replace(original, place, reward) {
        const { x, y, height } = game.view('object', reward!)
        eye.look()
        const at = game.globals.draw_mode ? undefined : eye.spot({ x, y }, height)
        if (!at || at.x <= 120 || at.x >= 640 || at.y <= 0 || at.y >= 480)
          return original(place!, reward!)
        game.rules.data.setInt16(place!, at.x, true)
        game.rules.data.setInt16(place! + 2, at.y, true)
        return 1
      },
      priority: -1,
    })
    this.recorder = new Recorder(game, false)
    this.recorder.start()
  }
  static async start(mission: number, random?: number): Promise<Quick> {
    const game = await begin({ mission, start: 'single', land: false, random })
    return new Quick(game, new Eye(game, await openFiles(mission)))
  }

  get turn(): number {
    return this.game.state.turn
  }
  get won(): boolean {
    return (this.game.globals.session_flags & WON) !== 0
  }
  /** The player can act. */
  get free(): boolean {
    const { level_flags_1: flags, message_box_state: box } = this.game.globals
    return !(flags & (LOCKED | OPENS)) && box === 0
  }

  /** Let time pass, with the turns of game/clock.ts. */
  wait(ticks = 1): void {
    const { game, camera } = this
    const { globals } = game
    for (; ticks > 0; ticks--) {
      if (this.turn !== this.known) this.ticks = 0
      this.known = this.turn
      if (++this.ticks > TOO_LONG) throw new Error(`Nothing goes on at turn ${this.turn}`)
      const length = game.tickLength
      this.time += length
      this.lastTurn ??= length - TURN
      const turn = this.time >= this.lastTurn + TURN
      if (turn) this.lastTurn += TURN
      camera.move(length / 1000, this.moves, globals.camera_drag as Drag, 0, 0)
      camera.before()
      game.point(this.pointed)
      game.tick({ turn, controls: () => this.events.splice(0).forEach(act => act()) })
      camera.after()
      if (turn) camera.turn()
      camera.at(1, 1)
      if (!this.busy) this.goOn()
    }
  }
  /** Enter closes a box of the script. Shift and Escape end its tour and give the input back. */
  private goOn(): void {
    const { globals } = this.game
    this.busy = true
    if (globals.message_box_state === BOX_OPEN) this.press(KEY.enter)
    if (globals.level_flags_1 & LOCKED && globals.message_box_state === 0 && this.turn > 1) {
      this.key(KEY.shift, true)
      this.wait()
      // Else Escape would open the menu
      if (globals.level_flags_1 & LOCKED) {
        this.key(KEY.escape, true)
        this.wait()
        this.key(KEY.escape, false)
      }
      this.key(KEY.shift, false)
      this.wait()
    }
    this.busy = false
  }
  until(right: () => unknown, ticks = 3000): boolean {
    while (!right() && ticks-- > 0) this.wait()
    return Boolean(right())
  }
  /** One order fits into a turn. The next one would take the place of the last. */
  private nextTurn(): void {
    const now = this.turn
    this.until(() => this.turn > now, 6)
  }

  private key(code: number, down: boolean): void {
    this.events.push(() => this.game.key(code, down))
  }
  private press(code: number, held?: number): void {
    if (held) this.key(held, true)
    this.key(code, true)
    this.wait()
    this.key(code, false)
    if (held) this.key(held, false)
    this.wait()
  }
  private mouse(down: boolean): void {
    this.events.push(() => this.game.mouse(MOUSE.left, down))
    this.wait()
  }
  /** Click on what `find` sees. False: it was not seen for so many ticks. */
  click(find: () => Pointed | undefined, ticks = 200, held?: number): boolean {
    for (; ; this.wait()) {
      if (ticks-- <= 0) return false
      if (!this.free) continue
      this.eye.look()
      const found = find()
      if (!found) continue
      this.pointed = found
      break
    }
    // The rules decide in one picture what a click in the next one means
    this.wait(2)
    this.eye.look()
    this.pointed = find() ?? this.pointed
    if (held) this.key(held, true)
    this.mouse(true)
    this.eye.look()
    this.pointed = find() ?? this.pointed
    if (held) this.events.push(() => this.game.mouse(MOUSE.left, false))
    if (held) this.key(held, false)
    if (held) this.wait()
    else this.mouse(false)
    return true
  }
  on(thing: Thing): () => Pointed | undefined {
    return () => this.eye.find(thing)
  }
  at(place: Place, off?: number): () => Pointed | undefined {
    return () => this.eye.findGround(place, off)
  }

  people(tribe: number, model?: number): Someone[] {
    const found: Someone[] = []
    this.game.each(one => {
      if (one.tribe === tribe && (model === undefined || one.model === model))
        found.push(this.game.view('person', one.address))
    }, PERSON)
    return found
  }
  things(kind: number, model?: number, tribe?: number): Records['object'][] {
    const found: Records['object'][] = []
    this.game.each(one => {
      if ((model ?? one.model) === one.model && (tribe ?? one.tribe) === one.tribe) found.push(one)
    }, kind)
    return found
  }
  shaman(): Someone | undefined {
    return this.people(0, SHAMAN)[0]
  }
  braves(): Someone[] {
    return this.people(0, BRAVE)
  }
  shots(spell: number): number {
    const { rules, state } = this.game
    return rules.bytes[this.game.view('tribe_profile', state.profiles).spell_stock + spell]! & 15
  }

  /** Move the camera with the arrow keys, until the place is this close to its middle. */
  go(to: Place, close: number): void {
    const { player } = this.game
    for (let i = 0; i < 400; i++) {
      const angle = (player.camera_angle * Math.PI) / 1024
      const x = short(to.x - player.camera_x)
      const y = short(to.y - player.camera_y)
      const right = x * Math.cos(angle) - y * Math.sin(angle)
      const ahead = x * Math.sin(angle) + y * Math.cos(angle)
      if (Math.abs(right) < close && Math.abs(ahead) < close) break
      let moves = 0
      if (ahead > close / 2) moves |= FORWARD
      if (ahead < -close / 2) moves |= BACK
      if (right > close / 2) moves |= RIGHT
      if (right < -close / 2) moves |= LEFT
      this.steer(moves)
      this.wait()
    }
    this.steer(0)
  }
  private steer(moves: number): void {
    for (const [bit, code] of STEERING)
      if ((moves ^ this.moves) & bit) this.key(code, (moves & bit) !== 0)
    this.moves = moves
  }
  /** Fly to the Shaman. */
  toShaman(): void {
    this.press(KEY.shaman)
    this.wait(10)
  }
  faceNorth(): void {
    this.press(KEY.north)
    this.wait(30)
  }

  isSelected({ id }: Thing): boolean {
    return (
      (this.game.view('person', this.game.object(id)!.address).selection_flags & IS_SELECTED) !== 0
    )
  }
  /** Nobody is selected, no spell in hand. */
  drop(): void {
    const { globals } = this.game
    const tool = globals.pointer_tool
    if (tool !== PEOPLE && tool !== SPELL_IN_HAND) return
    this.press(KEY.escape, KEY.shift)
    const none = () => !this.people(0).some(one => this.isSelected(one))
    this.until(() => globals.pointer_tool !== PEOPLE && none(), 10)
  }
  pick(one: Thing): boolean {
    this.drop()
    for (let i = 0; i < 12; i++) {
      if (!this.click(this.on(one))) return false
      if (this.until(() => this.isSelected(one), 10)) return true
    }
    return false
  }
  /** Select him too. */
  add(one: Thing): void {
    if (this.click(this.on(one), 40, KEY.ctrl)) this.until(() => this.isSelected(one), 10)
  }
  /** Select these people one after the other, and keep them as the group with this number. */
  store(group: number, [first, ...others]: Thing[]): void {
    if (!first) return
    this.pick(first)
    for (const one of others) this.add(one)
    this.press(KEY.group + group - 1, KEY.shift)
    this.nextTurn()
  }
  /** Select a group by its key. `who` is one of its people. */
  group(group: number, who: Thing): void {
    const others = () => this.people(0).filter(one => this.isSelected(one)).length
    const before = this.isSelected(who) ? others() : 0
    this.press(KEY.group + group - 1)
    if (before) this.nextTurn()
    this.until(() => this.isSelected(who), 12)
  }
  /** Draw a box around these people. */
  box(people: () => Thing[]): boolean {
    const { eye, game } = this
    this.until(() => this.free)
    eye.look()
    const boxes = people().flatMap(one => [eye.box(one) ?? []].filter(box => box.length))
    if (!boxes.length) return false
    const left = Math.min(...boxes.map(box => box[0]!)) - ROOM
    const top = Math.min(...boxes.map(box => box[1]!)) - ROOM
    const right = Math.max(...boxes.map(box => box[2]!)) + ROOM
    const bottom = Math.max(...boxes.map(box => box[3]!)) + ROOM
    const under = (x: number, y: number) =>
      eye.under(
        Math.min(Math.max(Math.round(x), LEFT_EDGE), RIGHT_EDGE),
        Math.min(Math.max(Math.round(y), TOP), BOTTOM)
      )
    // It has to begin on free ground
    let first: Pointed | undefined
    for (let i = 0; i < 40 && !first; i++) {
      const found = under(left - i, top - i)
      if (found.ground && !found.person && !found.thing) first = found
    }
    if (!first) return false
    this.pointed = first
    this.wait()
    this.mouse(true)
    this.wait()
    for (let i = 1; i <= 4; i++) {
      eye.look()
      this.pointed = under(left + ((right - left) * i) / 4, top + ((bottom - top) * i) / 4)
      this.wait(2)
    }
    this.mouse(false)
    return this.until(() => game.globals.pointer_tool === PEOPLE, 8)
  }
  /** Those who are selected go there. `more`: and what the next order says after it. */
  order(find: () => Pointed | undefined, ticks: number, more = false): void {
    this.click(find, ticks, more ? KEY.ctrl : undefined)
    this.nextTurn()
  }
  /** Click on a place of the control panel. */
  private panel(screen: Place, held?: number): void {
    this.pointed = { screen }
    this.wait()
    if (held) this.key(held, true)
    this.mouse(true)
    this.mouse(false)
    if (held) this.key(held, false)
    this.nextTurn()
  }
  /** Select the Shaman by her portrait. */
  her(): void {
    this.panel(PORTRAIT)
  }
  /** Select people of a kind by the row on the control panel, also those in huts: all, five or one. */
  kind(model: number, many: 'all' | 'five' | 'one' = 'all'): void {
    this.drop()
    const { y, from, width } = KINDS
    const held = { all: KEY.shift, five: KEY.ctrl, one: undefined }[many]
    this.panel({ x: from + model * width, y }, held)
  }
  selected(): Someone[] {
    return this.people(0).filter(one => this.isSelected(one))
  }

  /** Put up a building close to a place. False: it fits nowhere, or nobody knows it yet. */
  build(model: number, by: Place): boolean {
    const { globals } = this.game
    this.drop()
    this.press(KEY.buildings)
    this.wait(6)
    if (!this.button('click_building_button', model)) return false
    this.go(by, 1200)
    for (let i = 0; i < 160; i++) {
      const far = 460 * Math.sqrt(i)
      const place = { x: by.x + far * Math.cos(2.4 * i), y: by.y + far * Math.sin(2.4 * i) }
      this.eye.look()
      const found = this.eye.findGround(place, 400)
      if (!found) continue
      this.pointed = found
      this.wait(2)
      if (globals.session_flags & BLOCKED) continue
      this.mouse(true)
      this.mouse(false)
      this.nextTurn()
      if (globals.pointer_tool !== BUILDING_IN_HAND) return true
    }
    this.press(KEY.escape, KEY.shift)
    return false
  }

  /** Press the button of a spell or a building on the open tab. */
  private button(calls: 'click_spell_button' | 'click_building_button', wanted: number): boolean {
    const { rules } = this.game
    const { data } = rules
    for (let id = 1; id < 128; id++) {
      const address = rules.call('find_button', id)
      if (!address) continue
      const { on_left, key, click_place, size } = this.game.view('button', address)
      if (on_left !== rules.address(calls)) continue
      const its = calls === 'click_spell_button' ? rules.call('spell_order', key) : key
      if (its !== wanted) continue
      const middle = (i: number, whole: number) => {
        const start = data.getInt32(click_place + 4 * i, true)
        return Math.floor(((start + data.getInt32(size + 4 * i, true) / 2) * whole) / 0x10000)
      }
      this.pointed = { screen: { x: middle(0, 640), y: middle(1, 480) } }
      this.mouse(true)
      this.mouse(false)
      return true
    }
    return false
  }
  /** Cast a spell. False: there is no shot, or the Shaman has not let it go. */
  cast(spell: number, find: () => Pointed | undefined, ticks = 60): boolean {
    const { globals } = this.game
    const shots = this.shots(spell)
    if (!shots) return false
    if (!this.button('click_spell_button', spell)) {
      this.press(KEY.spells)
      if (!this.button('click_spell_button', spell)) return false
    }
    this.until(() => globals.pointer_tool === SPELL_IN_HAND, 8)
    this.click(find, ticks)
    this.wait(3)
    return this.until(() => this.shots(spell) < shots, 14)
  }
}

const short = (way: number) => (way << 16) >> 16
