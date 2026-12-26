/**
 * A player with random hands, for the page and for Node alike: orders, buildings, spells, keys,
 * tabs, and answers to message boxes. It reads only the state, so the same seed plays the same game.
 */
import type { Game } from '../game/game.ts'
import type { Records } from '../game/names.ts'

type Thing = Records['object']

/** `object.class`, and `object.model` of people that nobody can order about. */
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [WILD, ANGEL] = [1, 8]
/** Commands of the rules: select around a cell, order the selected, build, cast. */
const [SELECT, ORDER, BUILD, CAST] = [0x48, 0x57, 0x0e, 0x4f]
/** Orders for people, and the class of object they go to. */
const ORDERS = [
  [7, SCENERY],
  [8, BUILDING],
  [3, SCENERY],
  [0x13, BUILDING],
  [0x19, SCENERY],
  [0x1c, PERSON],
  [0x1c, PERSON],
  [6, PLAN],
  [9, BUILDING],
] as const
/** All but Armageddon, 18, which ends the game. */
const SPELLS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20]
const BUILDINGS = [1, 1, 4, 5, 7, 8, 13, 15]
/** Tabs of the control panel. */
const TABS = [38, 39, 40]
/**
 * Keys by their scan code: views nearer and higher, world view, home, places of the camera,
 * statistics, encyclopaedia, pause, menu, next building, next person.
 */
const KEYS = [13, 13, 12, 12, 28, 0xc7, 2, 3, 4, 0x1f, 0x3b, 0x19, 1, 0x30, 0x22]
const [ESCAPE, PAUSE] = [1, 0x19]
/** `level_flags_1`, `session_flags`, `message_box_state` */
const [MENU_OPEN, PAUSED, BOX_OPEN] = [0x80000000, 2, 2]
const ENCYCLOPAEDIA = 2
/** People of each tribe in a battle, and `object.model` of who fights. */
const EACH = 100
const FIGHTERS = [3, 3, 6, 4]
/** Ticks between two things the player does. */
const REST = 5

/** What the player does in each tick. Call it where the rules read their input. */
export function createPlayer(game: Game, seed: number): () => void {
  let state = seed
  const random = (below: number) => {
    // xorshift
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) % below
  }
  const one = <T>(of: readonly T[]): T => of[random(of.length)]!

  function things(kind: number, own = false): Thing[] {
    const found: Thing[] = []
    game.each(object => {
      if (own && object.tribe !== game.globals.player_tribe) return
      if (kind === PERSON && (object.model === WILD || object.model === ANGEL)) return
      found.push(object)
    }, kind)
    return found
  }
  function order() {
    const people = things(PERSON, true)
    if (!people.length) return
    const person = one(people)
    const what = random(5)
    if (what === 0) return game.order(SELECT, random(2), cell(person))
    if (what === 1) {
      const place = cell(person) + one([0, 0x808, 0x1000, 0x10])
      return game.order(BUILD, one(BUILDINGS) | (random(4) << 8), place & 0xffff)
    }
    if (what === 2) {
      const target = one(things(PERSON))
      const spell = one(SPELLS)
      const point = (target.x | (target.y << 16)) >>> 0
      return game.order(CAST, ((spell << 27) | cell(target)) >>> 0, point)
    }
    const [command, kind] = one(ORDERS)
    const near = things(kind)
      .toSorted((a, b) => distance(a, person) - distance(b, person))
      .slice(0, 12)
    if (!near.length) return
    const target = one(near)
    game.order(ORDER, (command | (target.id << 16)) >>> 0, cell(target))
  }
  function tap(code: number) {
    game.key(code, true)
    game.key(code, false)
  }

  let ticks = 0
  return () => {
    const { globals } = game
    if (ticks++ % REST) return
    if (globals.message_box_state === BOX_OPEN) return game.pressBoxButton(0)
    // It rarely stays long where the game stands still
    if (random(3)) {
      if (globals.level_flags_1 & MENU_OPEN) return tap(ESCAPE)
      if (game.rules.call('window_is_open', ENCYCLOPAEDIA)) return tap(ESCAPE)
      if (globals.session_flags & PAUSED) return tap(PAUSE)
    }
    const what = random(12)
    if (what === 0) tap(one(KEYS))
    else if (what === 1) game.pressButton(one(TABS))
    else order()
  }
}

/** Warriors, Firewarriors and Preachers of all four tribes in front of the camera, in four corners. */
export function createBattle(game: Game): void {
  const { player, rules } = game
  const place = rules.allocate(8)
  for (let i = 0; i < 4 * EACH; i++) {
    const [tribe, row] = [i & 3, i >> 2]
    const x = player.camera_x + (tribe & 1 ? 1 : -1) * (300 + (row % 10) * 200)
    const y = player.camera_y + (tribe & 2 ? 1 : -1) * (300 + Math.floor(row / 10) * 200)
    const height = rules.call('calc_point_height', x & 0xffff, y & 0xffff)
    ;[x, y, height].forEach((value, k) => rules.data.setUint16(place + 2 * k, value, true))
    rules.call('create_object', PERSON, FIGHTERS[row % FIGHTERS.length]!, tribe, place)
  }
}

/** The packed cell that orders want. */
const cell = ({ x, y }: Thing) => ((x >> 8) & 0xfe) | (y & 0xfe00)
const apart = (a: number, b: number) => Math.abs(((a - b + 0x8000) & 0xffff) - 0x8000)
const distance = (a: Thing, b: Thing) => apart(a.x, b.x) + apart(a.y, b.y)
