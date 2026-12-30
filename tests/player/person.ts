/**
 * Hands and eyes of a player who is not a person: presses keys, moves the pointer to things in
 * the world and on the control panel, and clicks. All of it goes the way of the page, tick by
 * tick, so a Recorder writes down a game as the page would. Used by tests/player/games.ts.
 */
import { CameraMan } from '../../app/controls/camera.ts'
import { BACK, type Drag, FORWARD, LEFT, RIGHT, TURN_RIGHT } from '../../app/controls/hands.ts'
import { TURN } from '../../bridge/clock.ts'
import type { Game, Pointed } from '../../bridge/game.ts'
import { MOUSE } from '../../bridge/input.ts'
import type { Records } from '../../bridge/names.ts'
import { BOX_OPEN, LOCKED, NO_PLACE } from '../../bridge/situation.ts'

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
/** Keys that move the camera. */
const STEERING = [
  [FORWARD, 0xc8],
  [BACK, 0xd0],
  [LEFT, 0xd3],
  [RIGHT, 0xd1],
  [TURN_RIGHT, 0xcd],
] as const
/** The world begins behind the control panel, on the original's screen. */
const [LEFT_EDGE, WIDTH, HEIGHT] = [120, 640, 480]
/** Units per pixel in the middle of the picture, about. */
const UNITS = 16
/** Rows: Options in the menu, and there the page Sound, its first slider and Back. */
const MENU_ROWS = [4, 27, 8, 33]
/** Text of an info panel about its entry, and the entry that takes a building down. */
const [ABOUT_ENTRY, TAKES_DOWN] = [863, -1]
/** `info_panel.phase`: open. */
const PANEL_OPEN = 1
/** The topic Water, a link in the list of topics, and the button of the encyclopaedia for back. */
const [WATER, GO_BACK] = [4, 0]
/** Below this the middle button turns the view. Above it moves it. */
const TURNS_BELOW = 390
/** Ticks: a box that somebody draws, and the look at what a click has done. */
const [STEPS, REST] = [16, 8]

export class Person {
  readonly game: Game
  readonly camera: CameraMan
  private pointed: Pointed = { screen: { x: 320, y: 240 } }
  private time = 0
  private lastTurn = -TURN
  private moves = 0
  /** How far the pointer goes in each tick, in pixels. */
  private readonly way = { x: 0, y: 0 }
  private events: (() => void)[] = []
  /** What else happens in every tick, where the engine reads its input. */
  also = () => {}

  constructor(game: Game, camera: CameraMan) {
    this.game = game
    this.camera = camera
  }

  /** Let time pass. */
  wait(ticks = 1): void {
    const { game, camera, way } = this
    for (; ticks > 0; ticks--) {
      const { screen } = this.pointed
      screen.x += way.x
      screen.y += way.y
      const length = game.tickLength
      this.time += length
      const turn = this.time >= this.lastTurn + TURN
      if (turn) this.lastTurn = Math.max(this.lastTurn + TURN, this.time - TURN)
      camera.move(length / 1000, this.moves, game.globals.camera_drag as Drag, way.x, way.y)
      camera.before()
      game.point(this.pointed)
      game.tick({
        turn,
        controls: () => {
          this.events.splice(0).forEach(act => act())
          this.also()
        },
      })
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

  /** Where a place of the map is in the picture, roughly: enough for the engine, which does not measure. */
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
    for (let i = 0; i < 400; i++) {
      const { camera_x, camera_y, camera_angle } = game.player
      const [right, away] = turned(near(to.x - camera_x), near(to.y - camera_y), camera_angle)
      if (Math.abs(right) < close && Math.abs(away) < close) break
      let moves = 0
      if (away > close / 2) moves |= FORWARD
      if (away < -close / 2) moves |= BACK
      if (right > close / 2) moves |= RIGHT
      if (right < -close / 2) moves |= LEFT
      this.steer(moves)
      this.wait()
    }
    this.steer(0)
    this.wait(12)
  }
  /** Hold the keys for these movements, and no others. */
  private steer(moves: number): void {
    for (const [bit, code] of STEERING) {
      const wanted = (moves & bit) !== 0
      if (wanted !== ((this.moves & bit) !== 0)) this.events.push(() => this.game.key(code, wanted))
    }
    this.moves = moves
  }

  /** The pointer over nothing but the control panel, on a button of it. */
  button(address: number): void {
    const { game } = this
    const { click_place, size } = game.view('button', address)
    const { data } = game.engine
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
    const { engine } = game
    for (let id = 1; id < 128; id++) {
      const at = engine.call('find_button', id)
      if (!at) continue
      const { on_left, key } = game.view('button', at)
      if (on_left !== engine.address(calls)) continue
      if ((calls === 'click_spell_button' ? engine.call('spell_order', key) : key) === wanted)
        return at
    }
    return 0
  }
  knows(building: number): boolean {
    return this.game.engine.call('building_button_state', building) !== 0
  }
  shots(spell: number): number {
    const { game, me } = this
    const profile = game.view(
      'tribe_profile',
      game.state.profiles + me * game.sizeOf('tribe_profile')
    )
    return game.engine.bytes[profile.spell_stock + spell]! & 15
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
  /** What a player does more rarely: the mouse for the camera, info panels, options and links. */
  useMouse(someone: Thing, thing: Thing): void {
    this.steer(TURN_RIGHT)
    this.wait(25)
    this.steer(0)
    this.wait(20)
    for (const y of [200, TURNS_BELOW + 40]) this.drag({ x: 300, y }, { x: 6, y: 2 })
    // A place on the round map. The original puts the pointer in its middle then
    this.pointed = { screen: { x: 30, y: 60 } }
    this.click()
    this.wait(60)

    this.select([someone])
    this.send({ x: someone.x + 2000, y: someone.y })
    this.entry(someone, 0, MOUSE.right)
    this.wait(60)
    this.entry(thing, 0)
    for (let i = 0; i < 2; i++) this.entry(thing, TAKES_DOWN)

    this.press(KEY.menu)
    for (const row of MENU_ROWS) {
      this.pointed = { screen: { x: 320, y: 240 }, row }
      this.click()
    }
    this.press(KEY.menu)
    this.press(KEY.help)
    this.wait(10)
    this.pointed = { screen: { x: 200, y: 100 }, link: { topic: WATER, contents: true } }
    this.click()
    this.pointed = { screen: { x: 328, y: 75 }, button: GO_BACK }
    this.click()
    this.press(KEY.help)
    this.wait(10)
  }
  /** The middle button moves or turns the view while the pointer goes some way. */
  private drag(from: Place, way: Place): void {
    this.pointed = { screen: from }
    this.wait()
    this.events.push(() => this.game.mouse(MOUSE.middle, true))
    this.wait(2)
    Object.assign(this.way, way)
    this.wait(STEPS)
    Object.assign(this.way, { x: 0, y: 0 })
    this.events.push(() => this.game.mouse(MOUSE.middle, false))
    this.wait(30)
  }
  /** Open the info panel of a thing, and click on an entry in it. */
  private entry(thing: Thing, number: number, button = MOUSE.left): void {
    this.go(thing)
    this.aimAt(thing)
    this.click(MOUSE.right)
    const panels = this.game.list('info_panels', 'info_panel')
    const panel = panels.findIndex(
      ({ used, phase, object }) => used && phase === PANEL_OPEN && object === thing.id
    )
    if (panel < 0) return
    const { screen } = this.pointed
    const entry = { object: thing.id, number }
    this.pointed = { screen, panel: true, stays: [panel], explains: ABOUT_ENTRY, entry }
    this.click(button)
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
      if (globals.session_flags & NO_PLACE) continue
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
