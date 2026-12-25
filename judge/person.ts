/**
 * Hands and eyes of a player who is not a person: presses keys, moves the pointer to things in
 * the world and on the control panel, and clicks. All of it goes the way of the page, tick by
 * tick, so a Recorder writes down a game as the page would. Used by judge/games.ts.
 */
import { CameraMan } from '../app/controls/camera.ts'
import { BACK, FORWARD, LEFT, RIGHT } from '../app/controls/hands.ts'
import { TURN } from '../game/clock.ts'
import type { Game, Pointed } from '../game/game.ts'
import { MOUSE } from '../game/input.ts'
import type { Records } from '../game/names.ts'

export type Thing = Records['object']
export interface Place {
  x: number
  y: number
}

/** `object.class` */
export const [PERSON, BUILDING, VEHICLE, SCENERY, PLAN] = [1, 2, 4, 5, 9]
/** Scan codes of keys. */
const KEY = {
  menu: 0x01,
  higher: 0x0c,
  nearer: 0x0d,
  pause: 0x19,
  enter: 0x1c,
  ctrl: 0x1d,
  statistics: 0x1f,
  space: 0x39,
  help: 0x3b,
  spells: 0xc7,
  buildings: 0xd2,
}
const ARROWS = [
  [FORWARD, 0xc8],
  [BACK, 0xd0],
  [LEFT, 0xd3],
  [RIGHT, 0xd1],
] as const
/** Bits of `level_flags_1` and `session_flags`, and `message_box_state`. */
const [LOCKED, NO_GROUND, BOX_OPEN] = [0x10000000, 0x200000, 2]
/** The world begins behind the control panel, on the original's screen. */
const [LEFT_EDGE, WIDTH, HEIGHT] = [120, 640, 480]
/** Units per pixel in the middle of the picture, about. */
const UNITS = 16
/** Ticks: a box that somebody draws, and the look at what a click has done. */
const [STEPS, REST] = [16, 8]

export class Person {
  readonly game: Game
  readonly camera: CameraMan
  private pointed: Pointed = { screen: { x: 320, y: 240 } }
  private time = 0
  private lastTurn = -TURN
  private moves = 0
  private events: (() => void)[] = []

  constructor(game: Game, camera: CameraMan) {
    this.game = game
    this.camera = camera
  }

  /** Let time pass. */
  wait(ticks = 1): void {
    const { game, camera } = this
    for (; ticks > 0; ticks--) {
      const length = game.tickLength
      this.time += length
      const turn = this.time >= this.lastTurn + TURN
      if (turn) this.lastTurn = Math.max(this.lastTurn + TURN, this.time - TURN)
      camera.move(length / 1000, this.moves)
      camera.before()
      game.point(this.pointed)
      game.tick({ turn, controls: () => this.events.splice(0).forEach(act => act()) })
      camera.after()
      if (turn) camera.turn()
      camera.at(1, 1)
    }
  }

  /** Wait until something is true, or for so many ticks. */
  until(right: () => boolean, ticks = 4000): boolean {
    while (!right() && ticks-- > 0) {
      this.answer()
      this.wait()
    }
    return right()
  }

  /** Close message boxes, and skip what holds the game up. */
  answer(): void {
    const { globals } = this.game
    if (globals.message_box_state === BOX_OPEN) {
      this.wait(8)
      this.press(KEY.enter)
      this.wait(12)
    }
  }
  get locked(): boolean {
    return (this.game.globals.level_flags_1 & LOCKED) !== 0
  }

  // Keys and buttons
  down(code: number): void {
    this.events.push(() => this.game.key(code, true))
    this.wait()
  }
  up(code: number): void {
    this.events.push(() => this.game.key(code, false))
    this.wait()
  }
  press(code: number): void {
    this.down(code)
    this.wait()
    this.up(code)
  }
  click(button = MOUSE.left, held?: number): void {
    this.wait(2)
    if (held) this.down(held)
    this.events.push(() => this.game.mouse(button, true))
    this.wait(2)
    this.events.push(() => this.game.mouse(button, false))
    this.wait(REST)
    if (held) this.up(held)
  }

  // The world
  things(kind: number, model?: number, tribe?: number): Thing[] {
    const found: Thing[] = []
    this.game.each(object => {
      if (model !== undefined && object.model !== model) return
      if (tribe !== undefined && object.tribe !== tribe) return
      found.push(object)
    }, kind)
    return found
  }
  get me(): number {
    return this.game.globals.player_tribe
  }
  own(kind: number, model?: number): Thing[] {
    return this.things(kind, model, this.me)
  }

  /** Where a place of the map is in the picture, roughly: enough for the rules, which do not measure. */
  private spot({ x, y }: Place): Place {
    const { camera_x, camera_y, camera_angle } = this.game.player
    const [right, away] = turned(near(x - camera_x), near(y - camera_y), camera_angle)
    return {
      x: within(WIDTH / 2 + right / UNITS, LEFT_EDGE, WIDTH - 10),
      y: within(HEIGHT / 2 - away / UNITS, 10, HEIGHT - 10),
    }
  }

  /** The pointer on the ground. */
  aim(place: Place): void {
    this.pointed = { screen: this.spot(place), ground: { x: wrap(place.x), y: wrap(place.y) } }
  }
  /** The pointer on somebody or something. */
  aimAt(thing: Thing): void {
    const { x, y, id } = thing
    this.pointed = {
      screen: this.spot(thing),
      ground: { x, y },
      ...(thing.class === PERSON ? { person: id } : { thing: id }),
    }
  }

  /** Move the camera there with the arrow keys, as far as they lead. */
  go(to: Place, close = 2500): void {
    const { game } = this
    const held = new Set<number>()
    for (let i = 0; i < 400; i++) {
      const { camera_x, camera_y, camera_angle } = game.player
      const [right, away] = turned(near(to.x - camera_x), near(to.y - camera_y), camera_angle)
      if (Math.abs(right) < close && Math.abs(away) < close) break
      this.moves = 0
      if (away > close / 2) this.moves |= FORWARD
      if (away < -close / 2) this.moves |= BACK
      if (right > close / 2) this.moves |= RIGHT
      if (right < -close / 2) this.moves |= LEFT
      for (const [bit, code] of ARROWS) {
        const wanted = (this.moves & bit) !== 0
        if (wanted === held.has(code)) continue
        if (wanted) held.add(code)
        else held.delete(code)
        this.events.push(() => game.key(code, wanted))
      }
      this.wait()
    }
    this.moves = 0
    for (const code of held) this.events.push(() => game.key(code, false))
    this.wait(12)
  }

  /** The pointer over nothing but the control panel, on a button of it. */
  button(address: number): void {
    const { game } = this
    const { click_place, size } = game.view('button', address)
    const { data } = game.rules
    const middle = (i: number, whole: number) =>
      Math.floor(
        ((data.getInt32(click_place + 4 * i, true) + data.getInt32(size + 4 * i, true) / 2) *
          whole) /
          0x10000
      )
    this.pointed = { screen: { x: middle(0, WIDTH), y: middle(1, HEIGHT) } }
    this.click()
  }
  /** The button of a building or a spell on the open tab. */
  private find(calls: 'click_building_button' | 'click_spell_button', wanted: number): number {
    const { game } = this
    const { rules } = game
    for (let id = 1; id < 128; id++) {
      const at = rules.call('find_button', id)
      if (!at) continue
      const { on_left, key } = game.view('button', at)
      if (on_left !== rules.address(calls)) continue
      if ((calls === 'click_spell_button' ? rules.call('spell_order', key) : key) === wanted)
        return at
    }
    return 0
  }
  knows(building: number): boolean {
    return this.game.rules.call('building_button_state', building) !== 0
  }
  shots(spell: number): number {
    const { game, me } = this
    const profile = game.view(
      'tribe_profile',
      game.state.profiles + me * game.sizeOf('tribe_profile')
    )
    return game.rules.bytes[profile.spell_stock + spell]! & 15
  }

  // What a player wants
  /** Skip the opening, until the game is the player's. */
  begin(): void {
    const { game } = this
    const free = () => !this.locked && game.globals.message_box_state === 0
    for (let quiet = 0; quiet < 40; quiet = free() ? quiet + 1 : 0) {
      this.answer()
      if (this.locked) this.press(KEY.space)
      this.wait()
    }
  }
  /** World view, statistics, encyclopaedia, menu, pause and views. */
  lookAround(): void {
    const { player } = this.game
    this.aim({ x: player.camera_x, y: player.camera_y })
    this.press(KEY.enter)
    this.wait(70)
    this.press(KEY.enter)
    this.wait(70)
    for (const key of [KEY.statistics, KEY.help, KEY.menu, KEY.pause]) {
      this.press(key)
      this.wait(30)
      this.press(key)
      this.wait(10)
    }
    for (const key of [KEY.nearer, KEY.higher, KEY.higher, KEY.nearer]) {
      this.press(key)
      this.wait(60)
    }
  }
  /** Nobody is selected, nothing in hand. */
  letGo(): void {
    const { camera_x: x, camera_y: y } = this.game.player
    this.aim({ x, y })
    this.click(MOUSE.right)
  }
  select(people: Thing[]): void {
    this.letGo()
    people.forEach((person, i) => {
      this.aimAt(person)
      this.click(MOUSE.left, i ? KEY.ctrl : undefined)
    })
  }
  /** Draw a box around a place. */
  box(from: Place, to: Place): void {
    this.letGo()
    this.aim(from)
    this.wait(2)
    this.events.push(() => this.game.mouse(MOUSE.left, true))
    const [x, y] = [near(to.x - from.x) / STEPS, near(to.y - from.y) / STEPS]
    for (let i = 1; i <= STEPS; i++) {
      this.wait()
      this.aim({ x: from.x + x * i, y: from.y + y * i })
    }
    this.wait(4)
    this.events.push(() => this.game.mouse(MOUSE.left, false))
    this.wait(REST)
  }
  /** Those who are selected go to a thing or a place. */
  send(to: Thing | Place): void {
    this.go(to)
    if ('id' in to) this.aimAt(to)
    else this.aim(to)
    this.click()
  }

  /** Put up a building near a place. False if it does not fit there or is not known yet. */
  build(model: number, by: Place): boolean {
    if (!this.knows(model)) return false
    const { globals } = this.game
    this.press(KEY.buildings)
    this.wait(4)
    const button = this.find('click_building_button', model)
    if (!button) return false
    this.button(button)
    this.go(by)
    for (let i = 0; i < 300; i++) {
      const far = 512 * Math.sqrt(i) * 0.9
      this.aim({ x: by.x + far * Math.cos(2.4 * i), y: by.y + far * Math.sin(2.4 * i) })
      this.wait(2)
      if (globals.session_flags & NO_GROUND) continue
      const plans = this.own(PLAN).length
      this.click()
      this.wait(8)
      if (this.own(PLAN).length > plans) return true
    }
    this.click(MOUSE.right)
    return false
  }
  cast(spell: number, at: Thing | Place): void {
    this.press(KEY.spells)
    this.wait(4)
    const button = this.find('click_spell_button', spell)
    if (!button) return
    this.button(button)
    this.go(at)
    if ('id' in at) this.aimAt(at)
    else this.aim(at)
    this.click()
  }
}

const near = (way: number) => way - 0x10000 * Math.round(way / 0x10000)
const wrap = (place: number) => Math.round(place) & 0xffff
/** A way on the map as the camera sees it: to the right and away. */
function turned(x: number, y: number, angle: number): [right: number, away: number] {
  const [sin, cos] = [Math.sin((angle * Math.PI) / 1024), Math.cos((angle * Math.PI) / 1024)]
  return [x * cos - y * sin, x * sin + y * cos]
}
export const distance = (a: Place, b: Place) => Math.hypot(near(a.x - b.x), near(a.y - b.y))
const within = (value: number, low: number, high: number) =>
  Math.round(Math.min(Math.max(value, low), high))
