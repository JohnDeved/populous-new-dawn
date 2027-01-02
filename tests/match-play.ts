/**
 * Whole matches without a browser: the real server, a real game with `Match` for every player, bad lines
 * between them, and a clock that runs as fast as the games. match.test.ts says which ones.
 */
import assert from 'node:assert/strict'
import { mock } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Clock, SHOW_TURN } from '../bridge/clock.ts'
import { Game } from '../bridge/game.ts'
import { Match, TOO_FAR } from '../bridge/match.ts'
import type { MatchFile } from '../bridge/match-file.ts'
import type { MatchPlan } from '../bridge/match-start.ts'
import { sumOf } from '../bridge/match-sum.ts'
import { Bot, dice, SPELLS } from './match-bot.ts'
import { packedFiles } from './packs.ts'
import { sharedProgram } from './pool.ts'

const [TICK, REJOINS] = [25, 700]
/** Classes of objects. */
const [PERSON, SPELL] = [1, 11]
/** Voices for an attack group near its goal, by its size, and so many turns a guess may be wrong about it. */
const [MARCHES, LARGE_MARCH, NEAR] = [0x2d, 0x30, 12]
/** Ticks after a turn. Sometimes it is one more. */
const TICKS = 3
/** Bytes of one attack group in the list of those that are on their way. */
const MARCH = 11
/** Virtual milliseconds of one turn of the engine, as on a normal computer. */
export const WORK = 0.7
/** Place in the state of what `break` changes: the mana of tribe 0. The random number would be right again in a turn. */
const MANA = 80 + 0x94d
/** Not among the spells of the bot: it ends a match. */
const ARMAGEDDON = 18

export const skip = !isBuilt() || !isPacked()

export const files = packedFiles()
let program = sharedProgram
/** `playMatch` has a clock of its own for the games. */
const realTime = performance.now.bind(performance)
type Complain = (error: unknown) => void
const fails: Complain = error => {
  throw error
}
/** A game before its main menu, with the files of a map. */
export async function booted(map: number, complain: Complain = fails): Promise<Game> {
  await files.load('core', `mission ${map}`)
  const game = new Game((program ??= readProgram()), { readFile: files.read, complain })
  game.boot()
  return game
}

/** A match once more from its file, all at once. Gives the sum of its last turn. `watch` gets it before that. */
export function again(
  game: Game,
  { plan, turns, orders }: MatchFile,
  watch = (_match: Match) => {}
): number {
  const match = new Match(game, plan, { send() {}, now: () => 0 })
  const records = orders.flatMap(([turn, ...rest]) => [
    ...new Uint8Array(Uint32Array.of(turn!).buffer),
    ...rest,
  ])
  match.hear(Uint8Array.from([...new Uint8Array(Uint32Array.of(turns).buffer), ...records]))
  watch(match)
  while (match.certainTurn < turns) match['playCertain']()
  const sum = sumOf(game.engine)
  match.end()
  return sum
}

/**
 * In turn 40 everybody gets an army, and spells again and again, so that something happens. `storm`: spells fall
 * from the sky too, every kind of them, and burnt ground cools in seconds and not in minutes.
 */
export function stage(game: Game, { people = 30, storm = false, armageddon, bare }: Plan): void {
  if (bare) return
  const { engine, state } = game
  const create = (kind: number, model: number, seat: number, x: number, y: number) =>
    engine.borrow(8, at => {
      ;[x, y, engine.call('calc_point_height', x, y)].forEach((value, i) =>
        engine.data.setUint16(at + 2 * i, value, true)
      )
      engine.call('create_object', kind, model, seat, at)
    })
  if (storm) game.globals.dme_restore_time = 32
  game.mod('stage').hook('process_tribes', {
    before() {
      const [turn, tribes] = [state.order_turn - 1, state.tribe_count]
      if (turn === 40)
        for (let i = 0; i < people * tribes; i++) {
          const [seat, k] = [i % tribes, Math.floor(i / tribes)]
          const { start_x, start_y } = game.tribe(seat)
          const x = (start_x + ((k % 8) - 4) * 220) & 0xffff
          const y = (start_y + ((k >> 3) - 3) * 220) & 0xffff
          create(PERSON, k % 5 === 4 ? 3 + (k % 4) : 2, seat, x, y)
        }
      if (storm && turn > 50 && turn % 4 === 0) {
        const random = dice(turn)
        const [seat, spell] = [random(tribes), SPELLS[random(SPELLS.length)]!]
        const { start_x, start_y } = game.tribe(random(tribes))
        const place = [start_x, start_y].map(at => (at + random(12000) - 6000) & 0xffff)
        create(SPELL, spell, seat, place[0]!, place[1]!)
      }
      if (turn === armageddon)
        create(SPELL, ARMAGEDDON, 0, game.tribe(0).start_x, game.tribe(0).start_y)
      if (turn % 100 === 0)
        for (let seat = 0; seat < tribes; seat++)
          for (const spell of SPELLS) engine.call('set_spell_stock', seat, spell, 2)
    },
  })
}

/** See `Result.lost`. */
const OFTEN = 20
/** One number for a turn and the sound in it. */
const IN_TURN = 0x1000
/** What somebody hears of people and things: how often each sound in each turn, and the attack groups by themselves. */
class Ears {
  readonly sounds = new Map<number, number>()
  readonly marches: March[] = []

  constructor(game: Game, turn: () => number) {
    game.events.on('play_sound', (object, sound) => {
      if (!object) return
      if (sound >= MARCHES && sound <= LARGE_MARCH)
        this.marches.push({ turn: turn(), leader: game.view('object', object).id, size: sound })
      else {
        const key = turn() * IN_TURN + sound
        this.sounds.set(key, (this.sounds.get(key) ?? 0) + 1)
      }
    })
  }
  /** How many there were of these, without some turns. */
  count(some: ReadonlySet<number>, silent: ReadonlySet<number>): number {
    let count = 0
    for (const [key, times] of this.sounds)
      if (some.has(key % IN_TURN) && !silent.has(Math.floor(key / IN_TURN))) count += times
    return count
  }
}
interface March {
  turn: number
  leader: number
  size: number
}

/** What must be the same in every game after a turn: what the engine has decided, and the attack groups on their way. */
export function stateOf({ engine, globals }: Game): string {
  const { combat_march_count: count, combat_marches: list } = globals
  return `${sumOf(engine)} ${engine.bytes.subarray(list, list + count * MARCH).join()}`
}

/** A game that never goes back: it gets closed turns, one after the other. Of the ticks it has the marches. */
function plainly(game: Game, plan: MatchPlan) {
  const match = new Match(game, plan, { send() {}, now: () => 0 })
  match['playTicks'] = () => {}
  return (turn: number, orders: Match['orders']) => {
    match['orders'].set(turn, orders.get(turn) ?? [])
    match.closed = turn
    // As if each turn were on a screen, or nobody would hear it
    match['shown'].turn = turn
    match['playCertain']()
    const state = stateOf(game)
    for (let i = 0; i < TICKS; i++) {
      game.engine.call('announce_combat_marches')
      // Who prays is quiet for a while when his picture is over, as in every game
      game.engine.call('step_animations')
      game.globals.frame_counter++
    }
    return state
  }
}

export type Trouble =
  | { at: number; what: 'restart' }
  /** The server does nothing for so long. */
  | { at: number; what: 'freeze'; seconds: number }
  | { at: number; who: number; what: 'cut' | 'reload' | 'leave' | 'break' }
  | { at: number; who: number; what: 'stall' | 'hide'; seconds: number }
export interface Plan {
  name: string
  map: number
  players: number
  seconds: number
  /** Milliseconds one way for each player, and how much more it often is. */
  delay: number[]
  jitter: number
  people?: number
  storm?: boolean
  /** The turn in which an Armageddon begins. */
  armageddon?: number
  troubles?: Trouble[]
  /** Nothing but what the players do, so that it plays again from its file. */
  bare?: boolean
  /** What a turn of the engine takes on the computers of these players, in place of `WORK`. */
  work?: number[]
}
export interface Result {
  turns: number
  /** How often the state of a player after a turn was the same as in the plain game. */
  same: number
  /** The first one that was not. */
  differs: string
  /** Messages of the server that two games are not equal. */
  told: number
  /** Whether all are the same at the end. */
  healed: boolean
  /** Sounds of people and things that a player who was there all the time has heard, for each in the plain game. */
  sounds: number[]
  /**
   * The kinds that player 0 has heard less than half as often, of those that come again and again. The plain game has his
   * ears: others hear his own spells, and theirs, as another kind.
   */
  lost: number[]
  /** Voices for attack groups in the plain game, and for each of the same players how his were different. */
  marches: {
    all: number
    players: Record<'counted' | 'unheard' | 'fewer' | 'extra' | 'otherSize', number>[]
  }
  /** Tribes that are out, and what each player was told at the end. */
  out: boolean[]
  ends: Match['result'][]
  orders: number
  /** Orders that did not count in the turn in which their player saw them. */
  moved: number
  /** Turns that a player saw twice or never, and ticks in which the picture stood still. */
  jumps: number
  stood: number
  /** Milliseconds of each tick: in the middle, 99 of 100, and the longest three. */
  ticks: [middle: number, most: number, ...longest: number[]]
  people: number
  did: Bot['did']
  seconds: number
  /** All orders with their turn and seat, as they have come to the server. */
  came: number[][]
}

/** `watch` gets each match as it begins. */
export async function playMatch(plan: Plan, watch = (_match: Match) => {}): Promise<Result> {
  const { map, players, seconds, delay, jitter, troubles = [], work = [] } = plan
  const random = dice(map * 7919 + players)
  const chance = () => random(1 << 20) / (1 << 20)
  const spare: Game[] = []
  const reloads = troubles.filter(({ what }) => what === 'reload').length
  for (let i = 0; i < players + reloads + 1; i++) spare.push(await booted(map))
  // Last: it puts stand-ins in place of what the files need, also of the time
  const { pass, Place } = await import('../server/place.ts')
  // Every match begins at the same time, and nothing is left of the one before it, also if that has failed
  mock.timers.reset()
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 })
  const place = new Place()
  const states = new Map<number, string>()
  const result = {
    same: 0,
    differs: '',
    told: 0,
    orders: 0,
    moved: 0,
    jumps: 0,
    stood: 0,
    people: 0,
  }
  const did = { boxes: 0, clicks: 0, places: 0, prayers: 0 }
  const ticks: number[] = []
  // How far a match gets in a tick must not hang on what else this computer does, or each run would be another one
  let worked = 0
  const matchPlan = {
    map,
    empty: [0, 1, 2, 3].filter(seat => seat >= players),
  }

  // The game that never goes back. It gets each turn as soon as the first player has it
  const plain = spare.pop()!
  const truth = plainly(plain, { ...matchPlan, seat: 0 })
  stage(plain, plan)
  const heard = new Ears(plain, () => states.size + 1)
  const { marches } = heard
  const equal: boolean[] = []
  function compare(match: Match, state: string, who: number) {
    const { certainTurn: turn } = match
    for (let next = states.size + 1; next <= turn; next++)
      states.set(next, truth(next, match['orders']))
    equal[who] = states.get(turn) === state
    if (equal[who]) result.same++
    else result.differs ||= `player ${who} in turn ${turn}`
  }

  class Page {
    readonly seat: number
    game = spare.pop()!
    match: Match | undefined
    link:
      | { socket: object; say(what: object | string): void; bytes(what: Uint8Array): void }
      | undefined
    gone = false
    /** It plays nothing until then, and hears nothing. */
    asleep = 0
    deaf = 0
    ears: Ears | undefined
    /** Turns of a gap, for example after a restart of the server. Their sounds come too late. */
    readonly silent = new Set<number>()
    private spoke = 0

    constructor(seat: number) {
      this.seat = seat
    }
    /** Later, but never in another order. */
    private line() {
      let last = 0
      return (what: () => void) => {
        const slow = chance() < 0.02 ? 300 : jitter * -Math.log(1 - chance())
        last = Math.max(last, Date.now() + delay[this.seat]! + slow, this.deaf)
        setTimeout(what, last - Date.now())
      }
    }
    join(fresh = false) {
      const { match, seat } = this
      const [up, down] = [this.line(), this.line()]
      const have = String(match?.closed ?? 0)
      const page = place.join(`player${seat}`, { have, ...(fresh && { new: '1' }) })
      const { socket } = page
      const isOpen = () => socket.readyState === WebSocket.OPEN
      const link = {
        socket,
        say: (what: object | string) => up(() => isOpen() && page.say(what)),
        bytes: (what: Uint8Array) => up(() => isOpen() && page.bytes(what.slice().buffer)),
      }
      this.link = link
      socket.heard = data => down(() => this.link === link && this.hear(data))
      socket.closed = () => {
        if (this.link !== link) return
        // What is still on its way is lost
        this.link = undefined
        this.match?.reconnected()
        setTimeout(() => this.gone || this.link || this.join(), REJOINS)
      }
      for (const news of socket.got.splice(0))
        socket.heard(news instanceof Uint8Array ? news : JSON.stringify(news))
    }
    private hear(data: string | Uint8Array) {
      const { link, match, seat } = this
      if (typeof data === 'string') {
        const said = JSON.parse(data)
        assert.ok(!said.refused, `refused: ${said.refused}`)
        if (said.differs !== undefined) {
          result.told++
          match?.again(said.differs)
        }
        if (!said.seats) return
        const ready = said.seats.filter((one: { ready: boolean } | null) => one?.ready).length
        if (said.playing) this.begin()
        else if (!said.seats[said.you].ready) link!.say({ ready: said.choice })
        else if (said.you === said.host && ready === players) link!.say({ start: true })
        return
      }
      match!.hear(data)
      // Own orders: the turn that they got, and the one that they asked for
      const view = new DataView(data.buffer, data.byteOffset)
      for (let at = 4; at < data.length; at += 20)
        if (data[at + 4] === seat && view.getUint32(at, true) !== view.getUint32(at + 5, true))
          result.moved++
      if (Date.now() - this.spoke < 1000) return
      this.spoke = Date.now()
      link!.say('here')
    }
    private begin() {
      const { game, seat } = this
      if (this.match) return
      const match = (this.match = new Match(
        game,
        { ...matchPlan, seat },
        {
          send: bytes => {
            if (bytes.length === 15) result.orders++
            this.link?.bytes(bytes)
          },
          now: Date.now,
        }
      ))
      stage(game, plan)
      const cost = work[seat] ?? WORK
      game.mod('work').hook('main_loop_inner', { before: () => void (worked += cost) })
      this.ears = new Ears(game, () => (match['plays'] ? match['turnNow'] : match.turn))
      match.measured(2 * delay[seat]!)
      watch(match)
      const play = match['playCertain'].bind(match)
      match['playCertain'] = () => {
        // It tells the attack groups of the last certain turn first. Now and then the match leaves the sounds of that
        // turn out. It needs a reason that is seen here too, or nobody would find a mistake in its own rule: far from
        // the picture or from the last closed turn, or the picture jumps
        const turn = match.certainTurn
        const far = Math.max(Math.abs(match.turn - turn), match.closed - turn)
        const mayBe = far > TOO_FAR || match['jumps'](Date.now())
        if (mayBe && match['isTooFar'](turn)) this.silent.add(turn)
        play()
        compare(match, stateOf(game), seat)
      }
      const [bot, clock] = [new Bot(game, 5 + 17 * seat + map), new Clock()]
      const tick = () => {
        if (this.gone || this.match !== match) return void Object.assign(did, add(did, bot.did))
        setTimeout(tick, TICK)
        if (Date.now() < this.asleep) return
        for (const due of clock.advance(match.time(Date.now()), () => game.tickLength)) {
          if (due === SHOW_TURN) continue
          const before = match.turn
          const isLive = !match.out[seat] && !match.behind
          bot.point()
          const began = realTime()
          let own = 0
          game.tick({
            ...due,
            controls() {
              const thinks = realTime()
              if (isLive) {
                bot.use()
                // A quick hand gives more than one order in a turn
                for (let i = due.turn ? random(4) : 0; i > 0; i--) {
                  bot.think()
                  match.give()
                }
              }
              own = realTime() - thinks
              match.give()
            },
          })
          if (match.turn > 100) ticks.push(realTime() - began - own)
          if (!due.turn) continue
          if (match.turn === before) result.stood++
          else if (match.turn !== before + 1) result.jumps++
        }
      }
      setTimeout(tick, random(83))
    }
    meets(trouble: Trouble) {
      const now = Date.now()
      const { socket } = this.link as { socket: { close(): void } }
      if (trouble.what === 'cut') socket.close()
      if (trouble.what === 'hide') this.asleep = now + trouble.seconds * 1000
      if (trouble.what === 'stall') this.asleep = this.deaf = now + trouble.seconds * 1000
      if (trouble.what === 'break') this.match!['copies'].certain.image[0]!.content[MANA]! ^= 0x55
      if (trouble.what === 'leave') {
        this.link!.say({ leave: true })
        this.gone = true
      }
      if (trouble.what === 'reload') {
        this.link = this.match = undefined
        socket.close()
        this.game = spare.pop()!
        setTimeout(() => this.join(), 3000)
      }
    }
  }

  const pages = Array.from({ length: players }, (_, seat) => new Page(seat))
  const began = realTime()
  pages.forEach((page, seat) => page.join(!seat))
  const rest = troubles.toSorted((a, b) => a.at - b.at)
  const { now } = performance
  performance.now = () => Date.now() + worked
  try {
    for (let second = 0; second < seconds; second++) {
      for (; rest[0] && rest[0].at <= second; rest.shift()) {
        const [trouble] = rest
        if (trouble!.what === 'restart') place.restart()
        else if (trouble!.what === 'freeze') place.freeze(trouble!.seconds * 1000)
        else pages[trouble!.who]!.meets(trouble!)
      }
      pass(1000)
      for (const { game } of pages) checkObjects(game)
      let living = 0
      plain.each(() => living++, PERSON)
      result.people = Math.max(result.people, living)
    }
  } finally {
    performance.now = now
  }
  const left = pages.filter(page => !page.gone)
  const turns = left.map(({ match }) => match!.certainTurn)
  assert.ok(Math.max(...turns) - Math.min(...turns) < 12, `turns ${turns}`)
  const came = place.match['log'].map(record => {
    const turn = new DataView(record.buffer, record.byteOffset).getUint32(0, true)
    return [turn, ...record.subarray(4)]
  })
  // It ends, and the bots say what they did
  for (const page of pages) page.gone = true
  place.restart()
  pass(1000)
  const there = pages.filter(
    ({ seat }) => !troubles.some(trouble => 'who' in trouble && trouble.who === seat)
  )
  ticks.sort((a, b) => a - b)
  const at = (part: number) => ticks[Math.floor(ticks.length * part)] ?? 0
  // Some others belong to the ticks. The plain game has none
  const kinds = new Set([...heard.sounds.keys()].map(key => key % IN_TURN))
  return {
    ...result,
    turns: Math.min(...turns),
    // Also of those who have left: they can have won before that
    ends: pages.map(({ match }) => match!.result),
    out: left[0]!.match!.out.slice(0, players),
    healed: left.every(({ seat }) => equal[seat]),
    sounds: there.map(
      ({ ears, silent }) => ears!.count(kinds, silent) / heard.count(kinds, silent)
    ),
    lost: there
      .filter(({ seat }) => !seat)
      .flatMap(({ ears, silent }) =>
        [...kinds].filter(kind => {
          const one = new Set([kind])
          const all = heard.count(one, silent)
          return all >= OFTEN && ears!.count(one, silent) < all / 2
        })
      ),
    marches: {
      all: marches.length,
      players: there.map(({ ears, silent }) => {
        const counts = (turn: number) => turn <= Math.min(...turns) && !silent.has(turn)
        return differences(marches, ears!.marches, counts)
      }),
    },
    ticks: [at(0.5), at(0.99), ...ticks.slice(-3)],
    did,
    came,
    seconds: (realTime() - began) / 1000,
  }
}

/**
 * The objects in each cell hang together, and all of them live. An object that the player's screen has kept
 * from another state would make a ring of them, and the page would stand still for ever.
 */
function checkObjects(game: Game) {
  const { data } = game.engine
  const { cells, objects } = game.state
  for (const { used, panel_object: id } of game.list('info_panels', 'info_panel'))
    assert.ok(!used || data.getUint16(objects + 179 * id + 0x2a, true) === 0x030a, `panel ${id}`)
  for (let cell = 0; cell < 16384; cell++) {
    let count = 0
    for (let id = data.getUint16(cells + 16 * cell + 6, true); id; count++) {
      assert.ok(
        count < 2000 && data.getUint8(objects + 179 * id + 0x2a),
        `cell ${cell}, object ${id}`
      )
      id = data.getUint16(objects + 179 * id + 0x20, true)
    }
  }
}

/** So many turns lie between two. */
const away = (one: March, other: March) => Math.abs(one.turn - other.turn)

/** In the turns that count. The same group is one with the same leader at about the same time. */
function differences(all: March[], heard: March[], counts: (turn: number) => boolean) {
  const left = [...all]
  const counted = all.filter(({ turn }) => counts(turn)).length
  const result = { counted, unheard: 0, fewer: 0, extra: 0, otherSize: 0 }
  const isNear = (one: March, other: March) =>
    one.leader === other.leader && away(one, other) <= NEAR
  for (const one of heard) {
    // The nearest. A group tells of itself every four turns, and the first would be the one before
    let at = -1
    for (const [i, other] of left.entries())
      if (isNear(one, other) && (at < 0 || away(one, other) < away(one, left[at]!))) at = i
    if (at < 0) result.extra += Number(counts(one.turn))
    else if (left.splice(at, 1)[0]!.size !== one.size) result.otherSize++
  }
  result.fewer = left.filter(({ turn }) => counts(turn)).length
  // Nothing at all of a group. Of one that is told three times in a second, one time can fall into a hole of the line
  result.unheard = all.filter(
    one => counts(one.turn) && !heard.some(other => isNear(one, other))
  ).length
  return result
}

const add = (a: Bot['did'], b: Bot['did']): Bot['did'] => ({
  boxes: a.boxes + b.boxes,
  clicks: a.clicks + b.clicks,
  places: a.places + b.places,
  prayers: a.prayers + b.prayers,
})
