/**
 * Duels of Shamans without a browser, one after the other: the real server, a real game with `Match` for every
 * player, lines with delay, jitter and holes, and players who see only their own screen (duel-bot.ts).
 * duel-count.ts says what each of them saw wrong. duel.test.ts proves it, and duels.ts makes the tables.
 */
import assert from 'node:assert/strict'
import { mock } from 'node:test'
import { Clock, SHOW_TURN } from '../bridge/clock.ts'
import type { Game } from '../bridge/game.ts'
import { Match } from '../bridge/match.ts'
import { sumOf } from '../bridge/match-sum.ts'
import type { Records } from '../bridge/names.ts'
import {
  type Click,
  DuelBot,
  type Eyes,
  type Hand,
  type Picture,
  type SkillName,
  SKILLS,
} from './duel-bot.ts'
import {
  apart,
  type Bad,
  BLAST,
  CASTS,
  count,
  type Counts,
  type Given,
  isDead,
  type Jump,
  LIGHTNING,
  type Look,
  type Man,
  part,
  type Place,
  SCREEN,
  type Spell,
  STEP,
  story,
  STRUCK,
  TURN,
  type View,
  wrap,
} from './duel-count.ts'
import { carryOut, holdsCast } from '../app/controls/at-once.ts'
import { booted, skip, WORK } from './match-play.ts'

export { skip }
export const [PERSON, TREE, EFFECT, SHOT, HELPER, SPELL] = [1, 5, 7, 8, 10, 11]
const [WARRIOR, FIREWARRIOR, SHAMAN, BODY] = [3, 6, 7, 12]
/** Models of effects and shots, and the spells that make them. */
const WAVES = new Map([
  [78, BLAST],
  [1, LIGHTNING],
  [30, LIGHTNING],
])
const SHOTS = new Map([
  [4, BLAST],
  [1, LIGHTNING],
])
const CELL = 512
const [IN_AIR, PUSHED] = [0x80000, 0x2000]
/** Commands: cast, walk near and cast, choose one, choose one more, send. What people are sent to do: walk, attack. */
const [CAST, COME_AND_CAST, PICK, PICK_MORE, SEND] = [0x51, 0x6e, 0x7b, 0x2a, 0x57]
/** Answer of `spell_target_allowed`, and the bit of `COME_AND_CAST` for a cast as soon as she is near. */
const [TOO_FAR, BY_ITSELF] = [-2, 0x80]
const [WALK, ATTACK] = [3, 0x1c]
/** The first duel, turns between two, and the longest one. More than a page can be ahead lie between two. */
const [FIRST, PAUSE, LONGEST] = [30, 30, 360]
/** Turns until there is one Blast more, and most of them. */
const [CHARGES, MOST] = [60, 4]
const LIFE = 1900
const FRAME = 1000 / 60
/** Where two Shamans fight. */
export const MIDDLE = { x: 40 * CELL + 256, y: 64 * CELL + 256 }

/** Heights by corners, counted in cells from the middle, and where the Shamans begin. */
interface Scene {
  land(x: number, y: number): number
  far: [least: number, most: number]
  blasts: number
  bolts: number
  /** Firewarriors and Warriors beside each Shaman. */
  army?: number
  wars: 'blast' | 'light' | 'army'
}
const within = (value: number, most: number) => Math.abs(value) <= most
export const SCENES = {
  field: { land: () => 128, far: [2400, 3200], blasts: 4, bolts: 0, wars: 'blast' },
  light: { land: () => 128, far: [3200, 5200], blasts: 4, bolts: 2, wars: 'light' },
  // Five cells of land between two waters
  water: {
    land: (_, y) => (within(y - 0.5, 2.5) ? 128 : 0),
    far: [1800, 2800],
    blasts: 4,
    bolts: 0,
    wars: 'blast',
  },
  // Two banks, and two cells of land between them
  bridge: {
    land: (x, y) => ((x < -4 || x > 4 ? within(y, 8) : within(y, 1)) ? 128 : 0),
    far: [2200, 3200],
    blasts: 4,
    bolts: 0,
    wars: 'blast',
  },
  // One stands on a hill with a steep edge
  cliff: {
    land: (x, y) => (x <= 0 ? 128 : within(y, 5) && x < 12 ? 128 + Math.min(x, 2) * 320 : 128),
    far: [2400, 3400],
    blasts: 4,
    bolts: 0,
    wars: 'blast',
  },
  army: { land: () => 128, far: [2400, 3200], blasts: 4, bolts: 1, army: 6, wars: 'army' },
  // In range from the first moment, so both cast at once
  together: { land: () => 128, far: [1800, 2000], blasts: 4, bolts: 0, wars: 'blast' },
} satisfies Record<string, Scene>
export type SceneName = keyof typeof SCENES

export interface DuelPlan {
  name: string
  scene: SceneName
  /**
   * `match`: as the page plays. `lockstep`: a page shows a turn when the server has closed it, and nothing
   * before. `none`: the same without any way, as on one computer.
   */
  mode: 'match' | 'lockstep' | 'none'
  /** Milliseconds there and back for each player. Four of them: the first and third against the others. */
  pings: number[]
  /** Middle of what comes on top of each way, how often it is 120 ms, and how often there is a hole of 0.3 to 1 s. */
  jitter?: number
  spikes?: number
  /** To the last player each message from the server takes up to so many milliseconds longer. */
  back?: number
  /** Seconds from one hole in the line of a player to the next. */
  holes?: number
  skills: SkillName[]
  seconds: number
  seed: number
}
export interface DuelResult {
  name: string
  counts: Counts[]
  turns: number
  /** Duels that were won by each team, those where both died in the same turn, and those without an end. */
  won: [number, number]
  both: number
  open: number
  /** Turns in which the pages were compared, and those that were not equal. */
  same: number
  differ: number
  /** Orders, and those that came too late for the turn in which their player saw them. */
  orders: number
  late: number
  /** Ticks in which a turn was due and none came. */
  stood: number
  /** A number for all pictures of all players. */
  mark: number
  worst: { weight: number; text: string }
  seconds: number
}

/** The same numbers again for the same seed, from 0 to 1. */
export function chances(seed: number) {
  let last = seed >>> 0
  return () => {
    last = (last + 0x6d2b79f5) >>> 0
    let now = Math.imul(last ^ (last >>> 15), last | 1)
    now ^= now + Math.imul(now ^ (now >>> 7), now | 61)
    return ((now ^ (now >>> 14)) >>> 0) / 2 ** 32
  }
}

const cellOf = ({ x, y }: Place) => ((x >> 8) & 0xfe) | (y & 0xfe00)

/** The place of the duels in one game. Everything here comes from the memory, so it is the same when a turn is played again. */
class Arena {
  private readonly game: Game
  private readonly scene: Scene
  private readonly players: number
  private readonly seed: number
  readonly middle: Place

  constructor(game: Game, plan: DuelPlan, middle: Place) {
    this.game = game
    this.scene = SCENES[plan.scene]
    this.players = plan.pings.length
    this.seed = plan.seed
    this.middle = middle
    game.mod('duels').hook('process_tribes', { before: () => this.turn(game.state.order_turn - 1) })
  }

  /** Two numbers of the first tribe that only scripts of computer players use: begin and end of the duel. */
  private get times() {
    return this.game.tribe(0)
  }
  get round(): number {
    return this.times.tower_cell
  }
  get over(): boolean {
    return this.times.convert_cell > 0
  }

  shaman(seat: number): Records['person'] | undefined {
    const { shaman } = this.game.tribe(seat)
    return shaman ? this.game.view('person', shaman) : undefined
  }
  height({ x, y }: Place): number {
    return (this.game.engine.call('calc_point_height', x & 0xffff, y & 0xffff) << 16) >> 16
  }
  /**
   * What the interface asks before it makes an order of a click with a spell in hand: more than 0 if it does. In the
   * cooldown it does not, and neither from the push of a Blast until she has landed.
   */
  allowed(seat: number, spell: number, { x, y }: Place): number {
    const { engine } = this.game
    return engine.borrow(4, at => {
      engine.data.setUint32(at, (x | (y << 16)) >>> 0, true)
      return engine.call('spell_target_allowed', seat, 0, spell, at, 0)
    })
  }
  all(kind: number, fits: (one: Records['object']) => boolean) {
    const found: Records['object'][] = []
    this.game.each(one => void (fits(one) && found.push(one)), kind)
    return found
  }
  private at<Any>(place: Place, use: (at: number) => Any): Any {
    const { engine } = this.game
    const values = [place.x, place.y, this.height(place)]
    return engine.borrow(8, at => {
      values.forEach((value, i) => engine.data.setUint16(at + 2 * i, value & 0xffff, true))
      return use(at)
    })
  }

  private turn(turn: number): void {
    const { times, players } = this
    if (turn === FIRST - 10) this.shape()
    if (turn < FIRST) return
    if (turn === FIRST || (this.over && turn >= times.convert_cell + PAUSE)) return this.begin(turn)
    if (this.over) return
    const dead = [0, 0]
    for (let seat = 0; seat < players; seat++) {
      const shaman = this.shaman(seat)
      if (!shaman || shaman.state === 3 || shaman.state === 2 || shaman.life <= 0) dead[seat % 2]!++
    }
    if (dead.includes(players / 2) || turn - this.round > LONGEST) times.convert_cell = turn
    if ((turn - this.round) % CHARGES) return
    const { engine } = this.game
    for (let seat = 0; seat < players; seat++) {
      const shots = engine.call('get_spell_stock', seat, BLAST) & 255
      engine.call('set_spell_stock', seat, BLAST, Math.min(MOST, shots + 1))
    }
  }

  /** Land and water, so far to each side that nobody flies over its end into the sea of the map. */
  private shape(): void {
    const { game, middle } = this
    const { engine } = game
    const [column, row, size] = [middle.x >> 9, middle.y >> 9, 23]
    for (let y = -size; y <= size; y++)
      for (let x = -size; x <= size; x++) {
        const cell = (((row + y) & 127) << 7) | ((column + x) & 127)
        engine.data.setInt16(game.state.cells + 16 * cell + 4, this.scene.land(x, y), true)
      }
    for (const { address } of this.all(TREE, one => apart(one, middle) < size * CELL * 1.5))
      engine.call('delete_object', address)
    // The engine does 1024 cells at a time and takes the next ones as they were: coasts would stay on dry land,
    // and people drown there. The second time all heights and flags are new
    for (let i = 0; i < 2; i++) {
      engine.call('queue_terrain_update', cellOf(middle), size + 2, 1)
      engine.call('process_terrain_updates')
    }
    engine.call('notify_terrain_objects', 1, cellOf(middle), size + 2, -1)
  }

  /** A new duel. Sides, places and distance change from one to the next. */
  private begin(turn: number): void {
    const { game, scene, times, players, middle } = this
    const { engine } = game
    times.tower_cell = turn
    times.convert_cell = 0
    const chance = chances(this.seed * 1000 + turn)
    const gone = (kind: number, fits: (one: Records['object']) => boolean) => {
      for (const { address } of this.all(kind, fits)) engine.call('delete_object', address)
    }
    const isHere = (one: Place) => apart(one, middle) < 12500
    gone(SPELL, isHere)
    gone(SHOT, isHere)
    gone(EFFECT, isHere)
    gone(HELPER, one => one.model === BODY && isHere(one))
    gone(PERSON, one => one.model === SHAMAN || isHere(one))
    const [least, most] = scene.far
    const far = least + chance() * (most - least)
    const swaps = chance() < 0.5 ? -1 : 1
    for (let seat = 0; seat < players; seat++) {
      const side = (seat % 2 ? 1 : -1) * swaps
      const beside = players > 2 ? (seat < 2 ? -1 : 1) * 500 : 0
      const place = {
        x: middle.x + Math.round((side * far) / 2),
        y: middle.y + beside + Math.round((chance() - 0.5) * 300),
      }
      this.at(place, at => engine.call('create_object', PERSON, SHAMAN, seat, at))
      const shaman = this.shaman(seat)!
      shaman.life = LIFE
      shaman.flags2 = (shaman.flags2 & ~(IN_AIR | PUSHED)) >>> 0
      game.tribe(seat).cast_cooldown = 0
      const stock: [number, number][] = [
        [BLAST, scene.blasts],
        [LIGHTNING, scene.bolts],
      ]
      for (const [spell, shots] of stock) {
        engine.call('enable_spell', spell, seat)
        engine.call('set_spell_stock', seat, spell, shots)
      }
      for (let i = 0; i < (scene.army ?? 0); i++) {
        const one = { x: place.x + side * (300 + 300 * (i % 2)), y: place.y + (i - 2.5) * 260 }
        const model = i % 2 ? WARRIOR : FIREWARRIOR
        this.at(one, at => engine.call('create_object', PERSON, model, seat, at))
      }
    }
  }

  look(time: number, turn: number, match?: Match): Look {
    const { game, players } = this
    const men: Man[] = []
    for (let seat = 0; seat < players; seat++) {
      const one = this.shaman(seat)
      const aside = one && match && game.asides?.get(one.id)
      men.push({
        seat,
        there: !!one,
        x: one ? (one.x + (aside?.x ?? 0)) & 0xffff : 0,
        y: one ? (one.y + (aside?.y ?? 0)) & 0xffff : 0,
        height: one ? one.height + (aside?.height ?? 0) : 0,
        pushX: one?.push_x ?? 0,
        pushY: one?.push_y ?? 0,
        state: one?.state ?? 0,
        life: one?.life ?? 0,
        air: !!one && (one.flags2 & IN_AIR) !== 0,
        // The picture of somebody who is struck begins with the third turn
        ...(one?.state === STRUCK &&
          (one.substate < 2 || one.substate >= 0x80) && { stands: true }),
      })
    }
    const spells: Spell[] = []
    const take = (
      kind: number,
      what: Spell['part'],
      spellOf: (model: number) => number | undefined
    ) =>
      game.each(({ id, tribe, model, x, y }) => {
        const spell = spellOf(model)
        if (spell && tribe >= 0 && tribe < players)
          spells.push({ id, seat: tribe, spell, part: what, at: { x, y } })
      }, kind)
    take(SPELL, 'cast', model => model)
    take(SHOT, 'shot', model => SHOTS.get(model))
    take(EFFECT, 'wave', model => WAVES.get(model))
    return { turn, time, round: this.round, over: this.over || turn < FIRST, men, spells }
  }
}

/** The page shows only closed turns, and an order gets the next one that the server can give. */
function playPlainly(match: Match): void {
  const lateness: number[] = []
  const hear = match.hear.bind(match)
  match.hear = message => {
    const { closed } = match
    hear(message)
    if (match.closed === closed) return
    lateness.push(match['starts'].at(-1)! - Math.min(...match['starts']))
    if (lateness.length > 60) lateness.shift()
  }
  match.give = () => {
    const { game, seat } = { game: match['game'], seat: match['seat'] }
    const { address, command } = game.waitingOrder
    if (!command) return
    const packet = game.engine.bytes.slice(address, address + 15)
    game.engine.bytes.fill(0, address, address + 15)
    packet.fill(0, 0, 4)
    match['given'].push({ seat, packet, turn: 0, at: Date.now() })
    match['tells'].send(packet)
  }
  match.work = () => {}
  match['playTurn'] = () => {
    match.give()
    if (!match['starts'].length) return
    // A tick is 25 ms long, and so few turns come later than this that a player does not mind
    const reserve = 25 + part(lateness, 0.95)
    const origin = Math.min(...match['starts']) + reserve
    const late = Date.now() - origin - (match.certainTurn + 1) * TURN
    match['pace'] = 1 + Math.min(Math.max(late / 1500, -0.08), 0.15)
    const least = match.closed - match.certainTurn > 3 ? match.closed - 1 : match.certainTurn + 1
    while (match.certainTurn < Math.min(least, match.closed)) match['playCertain']()
    match['shown'].turn = match.certainTurn
    for (const one of match['later'].splice(0)) one()
  }
}

export async function playDuels(
  plan: DuelPlan,
  /** For a test: changes what a page gets, or plays for it, and looks at the whole. */
  meddles?: (page: { seat: number; match: Match; eyes: Eyes }) => Hand | void,
  tells?: (views: View[]) => void
): Promise<DuelResult> {
  const players = plan.pings.length
  const [map, middle] =
    players > 2 ? [131, { x: 80 * CELL + 256, y: 114 * CELL + 256 }] : [80, MIDDLE]
  const teams = [0, 1, 0, 1].slice(0, players)
  const started = performance.now()
  const games: Game[] = []
  for (let i = 0; i < players; i++) games.push(await booted(map))
  const { Place: Server } = await import('../server/place.ts')
  // Every run has the same clocks, or two of them would differ
  mock.timers.reset()
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  const realTime = performance.now
  let worked = 0
  performance.now = () => Date.now() + worked
  const place = new Server()
  const sums = new Map<number, number>()
  const result = {
    same: 0,
    differ: 0,
    orders: 0,
    late: 0,
    stood: 0,
    mark: 0,
  }
  const note = (value: number) => {
    result.mark = Math.imul(result.mark ^ Math.round(value), 0x01000193) >>> 0
  }

  class Page {
    readonly seat: number
    readonly game: Game
    readonly arena: Arena
    readonly view: View
    match: Match | undefined
    gone = false
    private clicks: Click[] = []
    /** The game on the screen before the last turn. */
    private began: Look | undefined
    private readonly chance: () => number
    private bytes: ((what: Uint8Array) => void) | undefined
    private holeFrom = Infinity
    private holeTo = 0
    /** Orders that the page has not sent yet, and those that the server has not sent back. */
    private asked: Given[] = []
    private readonly open: Given[] = []

    constructor(seat: number) {
      this.seat = seat
      this.game = games[seat]!
      this.chance = chances(plan.seed * 101 + seat)
      this.arena = new Arena(this.game, plan, middle)
      const lists = { shown: [], given: [], jumps: [], heard: [], holes: [] }
      this.view = { seat, teams, truth: new Map(), ...lists }
      if (plan.holes) this.dig(1000)
    }
    /** The next hole in the line. */
    private dig(after: number) {
      this.holeFrom = after + this.chance() * 2 * plan.holes! * 1000
      this.holeTo = this.holeFrom + 300 + this.chance() * 700
    }
    /** Later, but never in another order. */
    private line(isBack = false) {
      const { chance } = this
      const way = plan.mode === 'none' ? 0 : plan.pings[this.seat]! / 2
      const { jitter = 0, spikes = 0 } = plan
      const back = isBack && this.seat === players - 1 ? (plan.back ?? 0) : 0
      let last = 0
      return (what: () => void) => {
        const now = Date.now()
        if (now > this.holeTo && plan.holes) this.dig(this.holeTo)
        const slow =
          (chance() < spikes ? 120 : jitter * -Math.log(1 - chance())) + (back && back * chance())
        const hole = now + way > this.holeFrom && now < this.holeTo ? this.holeTo : 0
        const { holes } = this.view
        if (hole && holes.at(-1) !== hole) holes.push(hole)
        last = Math.max(last, now + way + slow, hole)
        if (last <= now) what()
        else setTimeout(what, last - now)
      }
    }
    join() {
      const [up, down] = [this.line(), this.line(true)]
      const page = place.join(`player${this.seat}`, { have: '0', ...(!this.seat && { new: '1' }) })
      const say = (what: object | string) => up(() => page.say(what))
      this.bytes = what => {
        const copy = what.slice()
        up(() => page.bytes(copy.buffer))
      }
      let spoke = 0
      const hear = (data: string | Uint8Array) => {
        if (typeof data === 'string') {
          const said = JSON.parse(data)
          assert.ok(!said.refused, `refused: ${said.refused}`)
          if (said.differs !== undefined) result.differ++
          if (!said.seats) return
          const ready = said.seats.filter((one: { ready: boolean } | null) => one?.ready).length
          if (said.playing) this.begin()
          else if (!said.seats[said.you].ready) say({ ready: said.choice })
          else if (said.you === said.host && ready === players) say({ start: true })
          return
        }
        this.match!.hear(data)
        this.came(data)
        if (Date.now() - spoke < 1000) return
        spoke = Date.now()
        say('here')
      }
      page.socket.heard = data => down(() => !this.gone && hear(data))
      for (const news of page.socket.got.splice(0))
        page.socket.heard(news instanceof Uint8Array ? news : JSON.stringify(news))
    }
    /** Which turn the own orders have got. */
    private came(data: Uint8Array) {
      const view = new DataView(data.buffer, data.byteOffset, data.length)
      for (let at = 4; at < data.length; at += 20) {
        const [turn, seat] = [view.getUint32(at, true), data[at + 4]!]
        if (seat !== this.seat && data[at + 17] === CAST)
          this.view.heard.push({ seat, turn, time: Date.now() })
        if (seat !== this.seat) continue
        const given = this.open.shift()
        if (!given) continue
        given.got = view.getUint32(at, true)
        if (given.shown && given.got !== given.shown) result.late++
      }
    }

    private begin() {
      if (this.match) return
      const { arena, game, seat, view } = this
      const empty = [0, 1, 2, 3].filter(one => one >= players)
      const allies = players > 2 ? [2, 3, 2, 3] : [1, 1, 1, 1]
      const { mode } = plan
      const match = (this.match = new Match(
        game,
        { map, seat, empty, teams: allies },
        { send: bytes => this.send(bytes), now: Date.now }
      ))
      if (mode === 'match') match.measured(plan.pings[seat]!)
      else playPlainly(match)
      const eyes = this.eyes()
      const other = meddles?.({ seat, match, eyes })
      const mod = game.mod('duels seen')
      mod.hook('main_loop_inner', { before: () => void (worked += WORK) })
      // What the turn really begins with
      mod.hook('process_tribes', {
        before: () => {
          const last = view.shown.at(-1)
          const plays = mode === 'match' ? 'shown' : 'certain'
          if (match['plays'] !== plays) return
          this.began = !last || last.over || arena.over ? undefined : arena.look(0, match.turn)
        },
      })
      const playCertain = match['playCertain'].bind(match)
      match['playCertain'] = () => {
        playCertain()
        const { certainTurn: turn } = match
        view.truth.set(turn, arena.look(Date.now(), turn))
        const sum = sumOf(game.engine)
        const first = sums.get(turn) ?? sum
        sums.set(turn, first)
        if (first === sum) result.same++
        else result.differ++
      }
      const skill = SKILLS[plan.skills[seat] ?? plan.skills[0]!]
      const chance = chances(plan.seed * 977 + seat)
      const { wars } = SCENES[plan.scene]
      const hand: Hand = other ?? new DuelBot(eyes, skill, middle, wars, chance)
      const clock = new Clock()
      let frames = 0
      const began = Date.now() + Math.round(this.chance() * FRAME)
      const frame = () => {
        if (this.gone) return
        setTimeout(frame, began + ++frames * FRAME - Date.now())
        const click = match.turn > FIRST && hand.play(Date.now())
        if (click) this.clicks.push(click)
        for (const due of clock.advance(match.time(Date.now()), () => game.tickLength)) {
          if (due === SHOW_TURN) {
            this.show(match)
            continue
          }
          game.point({ screen: { x: 300, y: 200 }, ...hand.points })
          const before = match.turn
          game.tick({
            ...due,
            controls: () => {
              // As on the page: what follows a cast that waits is behind it
              while (this.clicks.length && !holdsCast(game)) this.act(match, this.clicks.shift()!)
              this.deliver(match)
            },
          })
          if (due.turn && match.turn === before && before > FIRST) result.stood++
        }
      }
      setTimeout(frame, began - Date.now())
    }

    private deliver(match: Match) {
      if (plan.mode === 'match') carryOut(this.game)
      else match.give()
      // The match does not take all of them
      if (!holdsCast(this.game)) this.asked = []
    }
    private send(bytes: Uint8Array) {
      this.bytes!(bytes)
      const given = bytes.length === 15 && this.asked.shift()
      if (!given) return
      // The turn that the order asks for is the one that shows it
      if (plan.mode === 'match')
        given.shown = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
      this.view.given.push(given)
      this.open.push(given)
      result.orders++
    }

    private show(match: Match) {
      const { arena, view } = this
      if (match.turn === (view.shown.at(-1)?.turn ?? 0)) return
      const last = view.shown.at(-1)
      const look = arena.look(Date.now(), match.turn, match)
      if (last && this.began) this.compare(last, this.began, arena.look(0, match.turn), look)
      view.shown.push(look)
      for (const { x, y, life, state } of look.men)
        for (const value of [x, y, life, state]) note(value)
      note(look.time)
    }

    /** The way from the last picture to this one, without the way that she has gone in the turn. */
    private compare(last: Look, began: Look, ended: Look, look: Look) {
      last.men.forEach((man, i) => {
        const [real, end, drawn] = [began.men[i]!, ended.men[i]!, look.men[i]!]
        if (isDead(man) || isDead(real)) return
        const way = (of: 'x' | 'y') =>
          wrap(drawn[of] - man[of]) - (end.there ? wrap(end[of] - real[of]) : 0)
        // After a gap she has walked on
        const far =
          (end.there ? Math.hypot(way('x'), way('y')) : apart(man, real)) -
          (began.turn - last.turn) * STEP
        if (far < STEP / 2) return
        const during: Jump['during'] =
          man.air || real.air
            ? 'air'
            : man.state === CASTS || real.state === CASTS
              ? 'cast'
              : 'foot'
        this.view.jumps.push({ turn: began.turn, seat: man.seat, far, during })
      })
    }

    /** What the player can see. Nothing here comes from the certain game or from an order of somebody else. */
    private eyes(): Eyes {
      const { arena, game, seat, view } = this
      const { engine } = game
      return {
        me: seat,
        teams,
        at(time): Picture | undefined {
          const { shown } = view
          const seen = time - SCREEN
          let i = shown.length - 1
          while (i > 0 && shown[i]!.time > seen) i--
          const [now, before] = [shown[i], shown[i - 1]]
          if (!now || now.time > seen) return
          // People glide from the last picture of a turn to the next
          const glides = before && before.round === now.round
          const share = glides ? Math.min(1, (seen - now.time) / TURN) : 1
          const men = now.men.map((one, k) => {
            // Nobody sees the life of others
            const man = one.seat === seat ? one : { ...one, life: NaN }
            const old = before?.men[k]
            if (!glides || !old?.there || !man.there || apart(old, man) > 3 * CELL) return man
            const way = (a: number, b: number) => (a + wrap(b - a) * share) & 0xffff
            return { ...man, x: way(old.x, man.x), y: way(old.y, man.y) }
          })
          const shots = now.spells.filter(({ part: which }) => which === 'shot')
          return { round: now.round, over: now.over, men, shots }
        },
        shots: spell => engine.call('get_spell_stock', seat, spell) & 255,
        mayCast() {
          const me = arena.shaman(seat)
          return !!me && arena.allowed(seat, BLAST, me) > 0
        },
        range(spell) {
          const { shaman } = game.tribe(seat)
          return shaman ? engine.call('spell_range', shaman, seat, spell) : 0
        },
        height: at => arena.height(at),
        army: () =>
          arena
            .all(
              PERSON,
              one =>
                one.tribe === seat &&
                (one.model === FIREWARRIOR || one.model === WARRIOR) &&
                apart(one, middle) < 9000
            )
            .map(({ id }) => id),
      }
    }

    /** The click becomes orders, as the interface gives them. */
    private act(match: Match, { time, deed }: Click) {
      const { arena, game, seat } = this
      if ('does' in deed) return deed.does()
      const me = arena.shaman(seat)
      if (!me || match.waits || arena.over) return
      const give = (command: number, first: number, second: number, spell = 0) => {
        game.order(command, first >>> 0, second >>> 0)
        this.asked.push({ click: time, spell, shown: 0, got: 0 })
        this.deliver(match)
      }
      if ('spell' in deed) {
        const { spell, at, on } = deed
        if (!(game.engine.call('get_spell_stock', seat, spell) & 255)) return
        const other = on === undefined ? undefined : arena.shaman(on)
        const to = other ?? at
        const answer = arena.allowed(seat, spell, to)
        if (answer === TOO_FAR) give(COME_AND_CAST, spell | BY_ITSELF, to.x | (to.y << 16))
        if (answer <= 0) return
        give(
          CAST,
          (spell << 27) | ((other?.id ?? 0) << 16) | cellOf(me),
          to.x | (to.y << 16),
          spell
        )
      } else if ('walk' in deed) {
        give(PICK, 0, me.id)
        give(SEND, WALK, cellOf(deed.walk))
      } else {
        const foe = arena.shaman(deed.attack)
        if (!foe) return
        deed.army.forEach((id, i) => give(i ? PICK_MORE : PICK, 0, id))
        give(SEND, ATTACK | (foe.id << 16), cellOf(foe))
      }
    }
  }

  const pages = games.map((_, seat) => new Page(seat))
  try {
    for (const page of pages) page.join()
    for (let ms = 0; ms < plan.seconds * 1000; ms++) mock.timers.tick(1)
  } finally {
    performance.now = realTime
    for (const page of pages) page.gone = true
  }
  const views = pages.map(({ view }) => view)
  tells?.(views)
  const counted = views.map(view => count(view))
  // The worst one of all. Not in the last turns: its end would be missing
  const end = Math.min(...views.map(({ truth }) => truth.size)) - 20
  const isWhole = ({ turn }: Bad) => turn < end && views.every(({ truth }) => truth.has(turn))
  const [worst] = counted
    .flatMap(({ bad }, seat) =>
      bad
        .filter(isWhole)
        .slice(0, 1)
        .map(one => ({ one, seat }))
    )
    .toSorted((a, b) => b.one.weight - a.one.weight)
  for (const { game, match } of pages) {
    match?.end()
    game.mod('duels').remove()
  }
  return {
    name: plan.name,
    counts: counted.map(({ counts }) => counts),
    turns: Math.min(...views.map(({ truth }) => truth.size)),
    ...result,
    ...winners([...views[0]!.truth.values()]),
    worst: worst
      ? { weight: worst.one.weight, text: story(views, worst.one, worst.seat) }
      : { weight: 0, text: '' },
    seconds: (realTime.call(performance) - started) / 1000,
  }
}

/** Who has died first in each duel. */
function winners(truth: Look[]) {
  const won: [number, number] = [0, 0]
  let [both, open] = [0, 0]
  for (let i = 1; i < truth.length; i++) {
    if (truth[i - 1]!.over || !truth[i]!.over) continue
    const isBeaten = (team: number) =>
      truth[i]!.men.every((man, seat) => seat % 2 !== team || isDead(man) || man.life <= 0)
    const [first, second] = [isBeaten(0), isBeaten(1)]
    if (first && second) both++
    else if (first) won[1]++
    else if (second) won[0]++
    else open++
  }
  return { won, both, open }
}
