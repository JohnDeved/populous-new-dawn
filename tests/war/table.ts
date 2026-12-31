/**
 * The table: a whole match in one engine, as fast as it goes. Every player has a screen, a camera, a mouse and keys of
 * his own, and the memory holds his screen only while it is his turn. The orders of all go into the same certain turn
 * of the page's own `Match`, so nobody waits and nothing is guessed.
 */
import { TURN } from '../../bridge/clock.ts'
import type { Game, Mod, Pointed } from '../../bridge/game.ts'
import { RESULT, Screen } from '../../bridge/match-memory.ts'
import { ALLOWED } from '../../bridge/match-orders.ts'
import type { MatchPlan } from '../../bridge/match-start.ts'
import { SHOWS, sumOf } from '../../bridge/match-sum.ts'
import { openAtHome } from '../../bridge/match-watch.ts'
import { Match } from '../../bridge/match.ts'
import { BUILDING_IN_HAND, IMPROVED } from '../../bridge/situation.ts'
import { connect } from '../connect.ts'
import { Bot, dice } from '../match-bot.ts'
import { again, booted } from '../match-play.ts'
import { Eye, openFiles } from '../player/eye.ts'
import type { Seat } from './hand.ts'
import { seatVillages } from './village.ts'
import { COUNTS, countOf, type Player, type WarFile } from './why.ts'

/** Turns of a minute, ticks of a turn, and turns from one look at who still lives to the next. */
export const MINUTE = 720
const [TICKS, LOOKS] = [3, 16]
/** The old bot gives no orders in the first turns. */
const BOT_WAITS = 30
/** Bytes of an order, and the one with the command. */
const [ORDER, COMMAND] = [15, 12]
/**
 * Class and model of what only one player has in his world: the figure in an info panel, and the light where he has
 * clicked. They are among the last objects.
 */
const OWN = new Set([0x030a, 0x3d07])
const OBJECTS = 2000
/** Bytes of all cells of the map. */
const CELLS = 16 * 128 * 128
/**
 * What the page's `Screen` leaves out, because the page tells it anew before each tick: the pointer. Here the next tick
 * is that of another player. The place on the ground under it has no name.
 */
const GROUND_POINT = [0x8926c7, 6] as const
const POINTER = {
  keys_up: 256,
  hud_left_down: 1,
  hud_button_under_pointer: 4,
  let_go_x: 4,
  let_go_y: 4,
  click_y: 4,
} as const

/** Somebody who plays through the page, on the table and over a line. */
export interface Hands {
  /** Before each tick: what he sees and does until `now`, in ms since the match began. */
  step(now: number): void
  /** What the page finds under his pointer, in the world and of the interface. */
  under(): Omit<Pointed, 'screen'>
  at(): string | undefined
  /** What he is about, in a few words. */
  readonly says?: string
  /** How often he has done what, and what has failed. */
  readonly count?: object
}
/** Somebody on a seat. Without hands, and if he is no `old` bot and has no village, he does nothing. */
export interface Side extends Player {
  sit?: (seat: Seat) => Hands
  /** Which row of chances he gets. In the second match of a pair he takes his own one along. */
  luck?: number
}

export interface TablePlan extends Pick<MatchPlan, 'map' | 'teams'> {
  seed: number
  minutes: number
  /** One for each seat, from 0 on. */
  sides: readonly Side[]
  /** Asked after each count. A seat: the match ends, and he has won. */
  decides?: (counts: WarFile['counts']) => number | undefined
  /** Gets the sum of each tenth turn. */
  check?: (turn: number, sum: number) => void
}
export interface Played {
  file: WarFile
  /** That of the hands, by seat. */
  hands: (object | undefined)[]
}

export async function playTable(plan: TablePlan): Promise<Played> {
  const { map, seed, sides, teams = [1, 1, 1, 1], decides, check } = plan
  const game = await booted(map)
  const { engine, globals } = game
  seatVillages(
    game,
    sides.map(({ village }) => village)
  )
  const matchPlan: MatchPlan = {
    map,
    seat: 0,
    empty: [0, 1, 2, 3].filter(seat => seat >= sides.length),
    teams,
    seed,
  }
  const match = new Match(game, matchPlan, { send() {}, now: () => 0 })
  // Nothing is guessed, and the ticks of the players have moved everything already
  match.work = () => {}
  match['playTicks'] = () => {}
  const file: WarFile = {
    plan: matchPlan,
    turns: 0,
    orders: [],
    players: sides.map(({ name, body, village }) => ({
      name,
      ...(body && { body }),
      ...(village && { village }),
    })),
    winner: -1,
    counts: [],
    says: [],
    sum: 0,
  }

  /** Whose screen is in memory. */
  let current = 0
  const lookAs = (seat: number) => {
    current = seat
    globals.player_tribe = seat
    globals.tribe_ptr = game.tribe(seat).address
  }
  /** The order that waits, if the page would send it. */
  const take = (turn: number): Uint8Array | undefined => {
    const { address, command } = game.waitingOrder
    if (!command) return
    const packet = engine.bytes.slice(address, address + ORDER)
    engine.bytes.fill(0, address, address + ORDER)
    if (!ALLOWED.has(packet[COMMAND]!)) return
    new DataView(packet.buffer).setUint32(0, turn, true)
    file.orders.push([turn, current, ...packet])
    return packet
  }
  match.give = () => {
    game.stepBox()
    const [seat, turn] = [current, match.certainTurn + 1]
    const packet = take(turn)
    if (packet) match['run']('certain', turn, () => match['carryOut']({ seat, packet }))
  }

  // Before the screens are taken, or only the one of seat 0 gives orders
  globals.session_flags_2 |= IMPROVED
  const eye = new Eye(game, await openFiles(map))
  keepLand(eye)
  const screens: Screen[] = []
  const hands: { seat: number; page: Seat['page']; player: Hands; said?: string }[] = []
  const bots: { seat: number; bot: Bot }[] = []
  for (const [seat, { name, sit, luck = seat }] of sides.entries()) {
    lookAs(seat)
    openAtHome(game)
    if (name === 'old') bots.push({ seat, bot: new Bot(game, 5 + 17 * luck + seed) })
    if (sit) {
      let player: Hands | undefined
      const page = connect(
        onlyFor(game, () => current === seat),
        () => player?.under() ?? {},
        () => player?.at()
      )
      const roll = dice(31 * seed + luck)
      player = sit({ game, seat, eye, page, chance: () => roll(1 << 20) / (1 << 20) })
      hands.push({ seat, page, player })
    }
    const screen = new Screen(game)
    const pointer = Object.entries(POINTER).map(
      ([global, size]) => [engine.address(global as keyof typeof POINTER), size] as const
    )
    for (const [at, size] of [GROUND_POINT, ...pointer])
      screen['parts'].push({ at, content: new Uint8Array(size) })
    screen.take()
    screens.push(screen)
  }
  const show = (seat: number) => {
    if (seat === current) return
    // The picture of the building in his hand stands in the cells and among the objects
    if (globals.pointer_tool === BUILDING_IN_HAND) match['dropPreview']()
    screens[current]!.take()
    lookAs(seat)
    screens[seat]!.put()
    // The engine tells only seat 0 that he has won or lost
    globals.session_flags = (globals.session_flags & ~RESULT) | (seat ? 0 : match['over'])
  }
  show(0)
  // People move their legs once in a tick, and not once for each player
  game.hooks.add('step_animations', {
    before: call => void (call.skip ||= current !== hands[0]?.seat),
  })

  hideOwn(game)

  const isOut = (seat: number) =>
    !!engine.call('is_tribe_out', seat) || !game.tribe(seat).people_count
  const areTogether = (a: number, b: number) => a === b || (teams[a] !== 1 && teams[a] === teams[b])
  const roll = dice(seed + 99)
  for (;;) {
    const turn = (match.closed = ++file.turns)
    const orders = match.orders.set(turn, []).get(turn)!
    if (turn > BOT_WAITS)
      for (const { seat, bot } of bots) {
        if (isOut(seat)) continue
        show(seat)
        for (let i = roll(4); i > 0; i--) {
          bot.think()
          // Here he has no pointer
          bot['steps'].length = 0
          const packet = take(turn)
          if (packet) orders.push({ seat, packet })
        }
      }
    show(0)
    match['playCertain']()
    for (const one of match['later'].splice(0)) one()
    for (let i = 0; i < TICKS; i++) engine.call('announce_combat_marches')
    if (turn % 10 === 0) check?.(turn, sumOf(engine))

    if (turn % COUNTS === 0) {
      file.counts.push([turn, countOf(game, sides.length)])
      file.winner = decides?.(file.counts) ?? -1
    }
    if (turn % LOOKS === 0) {
      const [first = -1, ...others] = sides.flatMap((_, seat) => (isOut(seat) ? [] : [seat]))
      if (others.every(other => areTogether(first, other))) file.winner = first
    }
    // What the players did now would belong to a turn that never comes
    if (file.winner >= 0 || turn >= plan.minutes * MINUTE) break

    for (let tick = 0; tick < TICKS; tick++)
      for (const hand of hands) {
        const { seat, player, page } = hand
        if (match.out[seat]) continue
        show(seat)
        player.step(((turn * TICKS + tick) * TURN) / TICKS)
        const { controls, camera, draw } = page
        controls.move!(TURN / TICKS / 1000)
        camera.before()
        controls.aim!()
        game.tick({ turn: false, controls: () => controls.deliver() })
        camera.after(0)
        camera.at(1, 1)
        controls.hear!()
        draw()
        if (player.says === undefined || player.says === hand.said) continue
        file.says.push([turn, seat, (hand.said = player.says)])
      }
  }
  file.sum = sumOf(engine)
  const counts = sides.map((_, seat) => hands.find(hand => hand.seat === seat)?.player.count)
  return { file, hands: counts }
}

/**
 * A match from its file once more, in an engine of its own and through the eyes of this seat. `check` gets the sum of
 * each tenth turn. Gives that of the last one, which must be the one in the file.
 */
export async function replay(
  file: WarFile,
  seat = file.plan.seat,
  check: TablePlan['check'] = undefined
): Promise<number> {
  const game = await booted(file.plan.map)
  seatVillages(
    game,
    file.players.map(({ village }) => village)
  )
  return again(game, { ...file, plan: { ...file.plan, seat } }, match => {
    const play = match['playCertain'].bind(match)
    match['playCertain'] = () => {
      play()
      const { certainTurn: turn } = match
      if (turn % 10 === 0) check?.(turn, sumOf(game.engine))
    }
  })
}

/**
 * Who waits beside a fight looks for a place where nothing stands, and the figure in an info panel stands right on the
 * one whom it is about. On the page it is only in the game on the screen. Here there is no other one.
 */
function hideOwn(game: Game): void {
  const move = () => {
    for (let id = SHOWS; id < OBJECTS; id++) {
      const one = game.object(id)
      if (one && OWN.has(one.class | (one.model << 8))) one.y ^= 0x8000
    }
  }
  game.hooks.add('fight_waiting_position', { before: move, after: move })
}

/** The eye copies the whole land at each look. It mostly is as it was, and that is quickly seen. */
export function keepLand({ game, ground }: Eye): void {
  const turn = ground.turn.bind(ground)
  const land = Buffer.alloc(CELLS)
  let last = -1
  let times = 0
  ground.turn = wholeFeet => {
    const { bytes } = game.engine
    const now = bytes.subarray(game.state.cells, game.state.cells + CELLS)
    const isSame = last === game.state.turn && land.equals(now)
    // One time for what is, and one for what was before
    times = isSame ? times + 1 : 1
    if (times > 2) return
    last = game.state.turn
    if (!isSame) land.set(now)
    turn(wholeFeet)
  }
}

/** The same game, but what the page of a player hooks into it rests while somebody else is at it. */
function onlyFor(game: Game, isMine: () => boolean): Game {
  type Hook = Parameters<Mod['hook']>[1]
  const wrapped = ({ before, after, replace }: Hook): Hook => ({
    ...(before && { before: call => void (isMine() && before(call)) }),
    ...(after && { after: call => void (isMine() && after(call)) }),
    ...(replace && {
      replace: (original, ...given) =>
        isMine() ? replace(original, ...given) : original(...given),
    }),
  })
  const modOf = (...given: Parameters<Game['mod']>): Mod => {
    const mod = game.mod(...given)
    return Object.assign(Object.create(mod), {
      hook: (name: Parameters<Mod['hook']>[0], hook: Hook) => mod.hook(name, wrapped(hook)),
      on: (name: Parameters<Mod['on']>[0], listener: (...given: number[]) => void) =>
        mod.on(name, (...told: number[]) => void (isMine() && listener(...told))),
    })
  }
  return new Proxy(game, {
    get: (from, name) => (name === 'mod' ? modOf : Reflect.get(from, name, from)),
    set: (to, name, value) => Reflect.set(to, name, value, to),
  })
}
