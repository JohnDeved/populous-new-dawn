/**
 * Quick hands for scripts that play well. Unlike tests/player/person.ts they only click on what the
 * picture shows at that moment, without the pauses of a person.
 */
import { writeFileSync } from 'node:fs'
import { CameraMan } from '../../app/controls/camera.ts'
import { BACK, type Drag, FORWARD, LEFT, RIGHT, TURN_RIGHT } from '../../app/controls/hands.ts'
import { Recorder } from '../../app/developer/record.ts'
import { pack } from '../../app/developer/recording.ts'
import { TURN } from '../../bridge/clock.ts'
import type { Game, Pointed } from '../../bridge/game.ts'
import { MOUSE } from '../../bridge/input.ts'
import type { Records } from '../../bridge/names.ts'
import {
  BOX_OPEN,
  BUILDING_IN_HAND,
  LOCKED,
  NO_PLACE,
  SELECTED as PEOPLE,
  SPELL_IN_HAND,
  WON,
} from '../../bridge/situation.ts'
import { apart, Eye, openFiles, type Place, WORLD } from './eye.ts'
import { begin, replay } from '../original/replay.ts'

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
  alt: 0x38,
  space: 0x39,
  north: 0x52,
  spells: 0xc7,
  followers: 0xc9,
  buildings: 0xd2,
}
const PORTRAIT = { x: 47, y: 131 }
/** The five buttons after the total. Firewarriors come before Preachers and Spies. */
const FOLLOWERS = [BRAVE, 3, 6, 4, 5]
const STEERING = [
  [FORWARD, 0xc8],
  [BACK, 0xd0],
  [RIGHT, 0xd1],
  [LEFT, 0xd3],
  [TURN_RIGHT, 0xcd],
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
  readonly recorder?: Recorder
  private readonly eye: Eye
  private readonly camera: CameraMan
  private readonly objects = new Map<number, Records['object'][]>()
  private looked = false
  private events: (() => void)[] = []
  private pointed: Pointed = { screen: { x: 320, y: 240 } }
  /** Ticks since a turn, and that turn. */
  private ticks = 0
  private known = 0
  private time = 0
  private lastTurn: number | undefined
  private victory: number | undefined
  private moves = 0
  /** Inside of what closes a box or ends a tour. */
  private busy = false

  private constructor(game: Game, eye: Eye, record: boolean, land: boolean) {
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
        game.engine.data.setInt16(place!, at.x, true)
        game.engine.data.setInt16(place! + 2, at.y, true)
        return 1
      },
      priority: -1,
    })
    if (record) {
      this.recorder = new Recorder(game, land)
      this.recorder.start()
    }
  }
  /**
   * Trials can skip writing down the input. They still play every tick.
   * With land, splashes and dust take object numbers as they do on the page. `campaign` is the
   * record, in hex, of a campaign that goes on with this mission.
   */
  static async start(
    mission: number,
    random?: number,
    record = true,
    land = false,
    campaign?: string
  ): Promise<Quick> {
    const start = campaign === undefined ? 'single' : 'campaign'
    const game = await begin({ mission, start, land, random, campaign })
    return new Quick(game, new Eye(game, await openFiles(mission)), record, land)
  }

  get turn(): number {
    return this.game.state.turn
  }
  get won(): boolean {
    return (this.game.globals.session_flags & WON) !== 0
  }
  /** An order can take several turns. Count the first tick with the flag, even mid-order. */
  get wonAt(): number | undefined {
    return this.victory
  }
  /** The player can act. */
  get free(): boolean {
    const { level_flags_1: flags, message_box_state: box } = this.game.globals
    return !(flags & (LOCKED | OPENS)) && box === 0
  }

  /** Let time pass, with the turns of bridge/clock.ts. */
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
      this.objects.clear()
      this.looked = false
      game.tick({ turn, controls: () => this.events.splice(0).forEach(act => act()) })
      if (this.won) this.victory ??= this.turn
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
    // Shift+Escape would end Armageddon before the armies fight (locked_action).
    const tour = () => globals.level_flags_1 & LOCKED && !this.game.state.armageddon
    if (tour() && globals.message_box_state === 0 && this.turn > 1) {
      this.key(KEY.shift, true)
      this.wait()
      // Else Escape would open the menu
      if (tour()) {
        this.key(KEY.escape, true)
        this.wait()
        this.key(KEY.escape, false)
      }
      this.key(KEY.shift, false)
      this.wait()
    }
    this.busy = false
  }
  /** Rest for some ticks before the first look around after this turn. */
  restAt(turn: number, ticks: number): void {
    this.rests.push([turn, ticks])
  }
  private readonly rests: [turn: number, ticks: number][] = []
  until(right: () => unknown, ticks = 3000): boolean {
    while (!right() && ticks-- > 0) this.wait()
    return Boolean(right())
  }
  /** One order fits into a turn. The next one would take the place of the last. */
  private nextTurn(): void {
    const now = this.turn
    this.until(() => this.turn > now, 6)
  }

  key(code: number, down: boolean): void {
    this.events.push(() => this.game.key(code, down))
  }
  press(code: number, held?: number): void {
    if (held) this.key(held, true)
    this.key(code, true)
    this.wait()
    this.key(code, false)
    if (held) this.key(held, false)
    this.wait()
  }
  mouse(down: boolean, button = MOUSE.left): void {
    this.events.push(() => this.game.mouse(button, down))
    this.wait()
  }
  /** Put the pointer on a pixel of the panel. */
  pointAt(screen: Place): void {
    this.pointed = { screen }
  }
  /** If the target moved out of sight, the pointer stays at the same pixel. */
  aim(find?: () => Pointed | undefined): void {
    this.eye.look()
    const { x, y } = this.pointed.screen
    this.pointed = find?.() ?? this.eye.under(x, y)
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
    // The engine decides in one picture what a click in the next one means
    this.wait(2)
    this.aim(find)
    if (held) this.key(held, true)
    this.mouse(true)
    this.aim(find)
    if (held) this.events.push(() => this.game.mouse(MOUSE.left, false))
    if (held) this.key(held, false)
    if (held) this.wait()
    else this.mouse(false)
    return true
  }
  /** In the picture. A click still has to find a pixel where nothing covers it. */
  visible(thing: Thing): boolean {
    if (!this.looked) {
      this.eye.look()
      this.looked = true
    }
    const box = this.eye.box(thing)
    if (!box) return false
    const [left, top, right, bottom] = box
    return left < WORLD[2] && top < WORLD[3] && right > WORLD[0] && bottom > WORLD[1]
  }
  on(thing: Thing): () => Pointed | undefined {
    return () => this.eye.find(thing)
  }
  at(place: Place, off?: number): () => Pointed | undefined {
    return () => this.eye.findGround(place, off)
  }

  people(tribe: number, model?: number): Someone[] {
    return this.things(PERSON, model, tribe).map(one => this.game.view('person', one.address))
  }
  things(kind: number, model?: number, tribe?: number): Records['object'][] {
    // A group of orders often looks for several kinds of people in the same picture.
    if (!this.objects.has(kind)) {
      const found: Records['object'][] = []
      this.game.each(one => found.push(one), kind)
      this.objects.set(kind, found)
    }
    return this.objects
      .get(kind)!
      .filter(
        one =>
          (model === undefined || one.model === model) &&
          (tribe === undefined || one.tribe === tribe)
      )
  }
  shaman(): Someone | undefined {
    return this.people(0, SHAMAN)[0]
  }
  braves(): Someone[] {
    return this.people(0, BRAVE)
  }
  shots(spell: number): number {
    const { engine, state } = this.game
    return engine.bytes[this.game.view('tribe_profile', state.profiles).spell_stock + spell]! & 15
  }

  /** Pan with the arrow keys. Stop when close enough or when a moving target leaves the picture. */
  go(to: Place, close: number, visible?: () => boolean): void {
    while (this.rests[0] && this.turn >= this.rests[0][0]) this.wait(this.rests.shift()![1])
    const { player } = this.game
    for (let i = 0; i < 400; i++) {
      if (visible && !visible()) break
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
  steer(moves: number): void {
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
    this.aim()
    this.mouse(true)
    this.wait()
    for (let i = 1; i <= 4; i++) {
      eye.look()
      this.pointed = under(left + ((right - left) * i) / 4, top + ((bottom - top) * i) / 4)
      this.wait(2)
    }
    this.aim()
    this.mouse(false)
    return this.until(() => game.globals.pointer_tool === PEOPLE, 8)
  }
  /** Those who are selected go there. `more`: and what the next order says after it. */
  order(find: () => Pointed | undefined, ticks: number, more = false): void {
    this.click(find, ticks, more ? KEY.ctrl : undefined)
    this.nextTurn()
  }
  /** Shift-click to keep the order on landing and pass a fight on the way. */
  insist(find: () => Pointed | undefined, ticks: number): void {
    this.click(find, ticks, KEY.shift)
    this.nextTurn()
  }
  /** Keep Alt and Ctrl down before pressing the mouse to queue a patrol point. */
  guard(find: () => Pointed | undefined): void {
    this.key(KEY.alt, true)
    this.key(KEY.ctrl, true)
    this.wait(3)
    this.order(find, 7)
    this.key(KEY.alt, false)
    this.key(KEY.ctrl, false)
    this.wait(2)
  }
  /** Click on a place of the control panel. */
  panel(screen: Place, held?: number): void {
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
    const column = FOLLOWERS.indexOf(model)
    if (column < 0) throw new Error(`No follower button for model ${model}`)
    this.drop()
    const held = { all: KEY.shift, five: KEY.ctrl, one: undefined }[many]
    this.panel({ x: 24 + column * 16, y: 165 }, held)
  }
  /** Page Up, then Ctrl-click the Brave column to take up to five with the same job. */
  bravesByTask(task: 'idle' | 'housed'): void {
    this.drop()
    this.press(KEY.followers)
    this.wait(16)
    this.click(() => ({ screen: { x: 22, y: task === 'idle' ? 265 : 305 } }), 4, KEY.ctrl)
    this.wait(6)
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
      if (globals.session_flags & NO_PLACE) continue
      this.aim()
      this.mouse(true)
      this.aim()
      this.mouse(false)
      this.nextTurn()
      if (globals.pointer_tool !== BUILDING_IN_HAND) return true
    }
    this.press(KEY.escape, KEY.shift)
    return false
  }

  /** Press the button of a spell or a building on the open tab. */
  button(
    calls: 'click_spell_button' | 'click_building_button',
    wanted: number,
    button = MOUSE.left
  ): boolean {
    const { engine } = this.game
    const { data } = engine
    for (let id = 1; id < 128; id++) {
      const address = engine.call('find_button', id)
      if (!address) continue
      const { on_left, key, click_place, size } = this.game.view('button', address)
      if (on_left !== engine.address(calls)) continue
      const its = calls === 'click_spell_button' ? engine.call('spell_order', key) : key
      if (its !== wanted) continue
      const middle = (i: number, whole: number) => {
        const start = data.getInt32(click_place + 4 * i, true)
        return Math.floor(((start + data.getInt32(size + 4 * i, true) / 2) * whole) / 0x10000)
      }
      this.pointed = { screen: { x: middle(0, 640), y: middle(1, 480) } }
      this.mouse(true, button)
      this.mouse(false, button)
      return true
    }
    return false
  }
  private spellButton(spell: number, button = MOUSE.left): boolean {
    if (this.button('click_spell_button', spell, button)) return true
    this.press(KEY.spells)
    return this.button('click_spell_button', spell, button)
  }
  /** Right-click a known spell to pause or resume charging it. */
  charge(spell: number, enabled: boolean): boolean {
    const { game } = this
    const profile = game.view('tribe_profile', game.state.profiles)
    if (!(profile.spells & (1 << spell))) return false
    const ready = () => !(profile.paused_spells & (1 << (spell - 1))) === enabled
    return ready() || (this.spellButton(spell, MOUSE.right) && this.until(ready, 12))
  }
  /** Cast a spell. False: there is no shot, or the Shaman has not let it go. */
  cast(spell: number, find: () => Pointed | undefined, ticks = 60): boolean {
    const { globals } = this.game
    const shots = this.shots(spell)
    if (!shots || !this.spellButton(spell)) return false
    this.until(() => globals.pointer_tool === SPELL_IN_HAND, 8)
    this.click(find, ticks)
    this.wait(3)
    return this.until(() => this.shots(spell) < shots, 14)
  }
}

const short = (way: number) => (way << 16) >> 16

/** One recorded win, or two sets of six starts without replacing the file. */
export async function runRoute(
  mission: number,
  play: (p: Quick, show: boolean) => void,
  { show = false, starts = false, land = false } = {}
) {
  const seeds = starts
    ? [0x1234567, 0x13579b].flatMap(step => Array.from({ length: 6 }, (_, i) => (i + 1) * step))
    : [undefined]
  for (const seed of seeds) {
    const p = await Quick.start(mission, seed, true, land)
    const label = `Mission ${mission}, seed ${p.game.state.random}`
    play(p, show)
    if (p.wonAt === undefined) {
      const message = `${label}: no victory by turn ${p.turn}`
      if (!starts) throw new Error(message)
      console.log(message)
      continue
    }
    if (!starts) p.wait(60) // Show the celebration in Watch
    const recording = p.recorder?.result
    if (!recording) throw new Error('No recording')
    const { difference, won } = await replay(recording, true)
    if (difference || won !== p.wonAt) throw new Error(difference ?? 'Victory turn changed')
    const seconds = ((won * TURN) / 1000).toFixed(3)
    console.log(`${label}: won on turn ${won} (${seconds} s), ${recording.sums.length} checks`)
    if (starts) continue
    const name = `speedrun-${mission}`
    const file = await pack(recording)
    writeFileSync(new URL(`recordings/${name}.gz`, import.meta.url), file)
    console.log(`?watch=${name}, ${file.length} bytes`)
  }
}
