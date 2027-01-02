// Somebody who only watches a match. What he sees must be the game of the players, turn by turn, whatever he does
// and however his line is, and nothing of his may reach them.
import assert from 'node:assert/strict'
import { type TestContext, test } from 'node:test'
import { Clock, SHOW_TURN } from '../bridge/clock.ts'
import type { Game } from '../bridge/game.ts'
import { MOUSE } from '../bridge/input.ts'
import { GAP, Match } from '../bridge/match.ts'
import type { MatchPlan } from '../bridge/match-start.ts'
import { sumOf } from '../bridge/match-sum.ts'
import { BUILDING_IN_HAND, LOST, NO_PANEL, SPELL_IN_HAND, WON } from '../bridge/situation.ts'
import { Bot, dice } from './match-bot.ts'
import { booted, type Plan, skip, stage } from './match-play.ts'

const [TURN, TICK] = [1000 / 12, 25]
/** Class of people. */
const PERSON = 1
/** Commands: a player leaves, and one pauses or goes on. */
const [GONE, PAUSE] = [0x1c, 0x1d]
/** Bits of `render_flags`, and of `tribe.flags2`. The action of the first key for a place of the camera. */
const [SEEN_THROUGH, HIDDEN, CAMERA_PLACES, STORES_PLACE] = [0x4000, 0x10, 0x3c, 0x1e]
/** Cues of the Shaman as she casts: the first, the end of those for her own player, the first for others, the last. */
const [VOICE, OTHERS_DIE, FOR_ENEMIES, LAST_VOICE] = [0x76, 0x88, 0x8a, 0x9f]
/** Cues for one player only: his Shaman dies, his tower's alarm, a new Brave or Shaman, somebody who is lost. */
const FOR_ONE = [0x0f, 0x23, 0x28, 0x6b, 0xe1, 0xe2]
/** Bit of `game_flags`: an Armageddon is on. Of `input_lock_owners`: it has locked the input. */
const [ARMAGEDDON, ITS_LOCK] = [2, 0x20]
/** Half of the world, and a cell. */
const [HALF, CELL] = [0x8000, 512]
/** Turns until a player of the plan has won for sure: the engine looks each 16. */
const UNTIL_WON = 40

const TURNS = 640
const STAGED: Plan = {
  name: 'watched',
  map: 133,
  players: 4,
  seconds: 0,
  delay: [],
  jitter: 0,
  storm: true,
  armageddon: 300,
}

/** A match that was played: the orders of each turn, and the sums that the players had after them. */
interface Played {
  plan: MatchPlan
  orders: Match['orders']
  sums: number[]
}

const bytesOf = (...numbers: number[]) => new Uint8Array(Uint32Array.from(numbers).buffer)
function packetOf(command: number, first = 0): Uint8Array {
  const packet = new Uint8Array(15)
  packet[4] = first
  packet[12] = command
  return packet
}

/** As player 3 has it, while bots play for all. One pauses, two leave, there is an Armageddon, and he wins. */
async function play(): Promise<Played> {
  const plan = { map: 133, seat: 3 }
  const game = await booted(plan.map)
  const match = new Match(game, plan, { send() {}, now: () => 0 })
  stage(game, STAGED)
  const { orders } = match
  const add = (turn: number, seat: number, packet: Uint8Array) =>
    orders.set(turn, [...(orders.get(turn) ?? []), { seat, packet }])
  const bots = [5, 6, 7, 8].map(seed => new Bot(game, seed))
  const sums = [sumOf(game.engine)]
  while (match.certainTurn < TURNS) {
    match.closed++
    match['playCertain']()
    const { certainTurn: turn } = match
    sums.push(sumOf(game.engine))
    if (turn > 200 && turn < 230) continue
    for (const [seat, bot] of bots.entries()) {
      game.globals.player_tribe = seat
      bot.think()
      // Only his orders count here
      bot['steps'].length = 0
      const { address, command } = game.waitingOrder
      const packet = game.engine.bytes.slice(address, address + 15)
      game.engine.bytes.fill(0, address, address + 15)
      if (command) add(turn + 1, seat, packet)
    }
    game.globals.player_tribe = plan.seat
    if (turn === 100) for (const at of [200, 230]) add(at, 1, packetOf(PAUSE))
    if (turn === 100) add(330, 0, packetOf(GONE, 4))
    if (turn === 100) for (const seat of [1, 2]) add(TURNS - UNTIL_WON, seat, packetOf(GONE, 4))
  }
  assert.equal(match.result, 'won')
  match.end()
  return { plan, orders, sums }
}
let playing: Promise<Played> | undefined

interface Line {
  /** The turn in which he comes. */
  from: number
  /** Milliseconds that a message takes, always in order, and seconds in which the line is gone: from, to. */
  jitter?: number
  gone?: [number, number][]
}

/** He clicks, gives orders, presses keys and buttons, and looks at another player or with nobody's eyes again and again. */
class Hands {
  private readonly bot: Bot
  private readonly random = dice(77)
  private readonly game: Game
  private readonly match: Match
  /** How often he has changed. */
  changes = 0
  constructor(game: Game, match: Match) {
    this.game = game
    this.match = match
    this.bot = new Bot(game, 3)
  }
  point() {
    this.bot.point()
  }
  use() {
    const { bot, game, match, random } = this
    bot.use()
    for (let i = random(3); i > 0; i--) {
      bot.think()
      match.give()
    }
    if (!random(6)) for (const down of [true, false]) game.key(1 + random(0x58), down)
    if (!random(6)) game.pressButton(1 + random(60))
    if (random(9)) return
    const { eyes } = match
    const seat = random(6) - 1
    match.eyes = seat > 3 ? undefined : seat
    if (match.eyes !== eyes) this.changes++
  }
}

/** Cells from his camera to the start of a tribe. */
function fromHome(game: Game, seat: number): number {
  const { start_x, start_y } = game.tribe(seat)
  const { camera_x, camera_y } = game.player
  const ways = [camera_x - start_x, camera_y - start_y]
  return Math.max(...ways.map(way => Math.abs(((way + HALF) & 0xffff) - HALF))) / CELL
}

/** He watches the match to its end. `busy`: with his hands. */
async function watch(t: TestContext, line: Line, busy = true) {
  const { plan, orders, sums } = await (playing ??= play())
  const { from, jitter = 15, gone = [] } = line
  const game = await booted(plan.map)
  const random = dice(from + jitter)
  let now = 5000
  const told: string[] = []
  const match = new Match(
    game,
    { ...plan, seat: -1 },
    {
      now: () => now,
      send(bytes) {
        const [turn, sum] = new Uint32Array(bytes.slice().buffer)
        assert.deepEqual([bytes.length, sum], [8, sums[turn!]], `sent after turn ${turn}`)
        told.push('sum')
      },
      over: winners => told.push(`won ${winners}`),
      ended: () => assert.fail('it is not his end'),
      out: seat => told.push(`out ${seat}`),
    }
  )
  t.after(() => match.end())
  stage(game, STAGED)
  let early = 0
  const isEarly = () => match['plays'] === 'certain' && match.certainTurn > match.turn
  t.after(game.events.on('play_sound', () => isEarly() && early++))
  // Spells that he hears as they are cast, by the player whom he watches and by others
  const voices = { own: 0, others: 0 }
  let caster = -1
  const carryOut = match['carryOut'].bind(match)
  match['carryOut'] = order => {
    caster = order.seat
    carryOut(order)
    // Else they are told at the end of the turn
    match['tellSounds']()
    caster = -1
  }
  t.after(
    game.events.on('play_sound', (_, cue) => {
      const isOwnVoice = cue >= VOICE && cue < OTHERS_DIE
      if (match.eyes === undefined)
        assert.ok(!isOwnVoice && !FOR_ONE.includes(cue), `${cue} for one player`)
      if (caster < 0 || cue < VOICE || cue > LAST_VOICE) return
      const isOwn = caster === match.eyes
      assert.equal(cue < FOR_ENEMIES, isOwn, `voice of ${caster}`)
      voices[isOwn ? 'own' : 'others']++
    })
  )
  /** How often the camera was taken to the Armageddon in the middle of it. */
  let taken = 0
  game.mod('test').hook('restore_armageddon_view', {
    before: () => void (game.state.game_flags & ARMAGEDDON && taken++),
  })
  const certain = match['playCertain'].bind(match)
  match['playCertain'] = () => {
    certain()
    assert.equal(sumOf(game.engine), sums[match.certainTurn], `certain turn ${match.certainTurn}`)
  }

  /** What the server says at this moment: closed turns, and orders of the next two too. */
  const news = (closed: number, after: number) => {
    const all = [...orders].filter(([turn]) => turn > after && turn <= closed + 2)
    const records = all.flatMap(([turn, given]) =>
      given.flatMap(({ seat, packet }) => [...bytesOf(turn), seat, ...packet])
    )
    return Uint8Array.of(...bytesOf(closed), ...records)
  }
  const last = sums.length - 1
  const waiting: { at: number; message: Uint8Array }[] = []
  let [closed, arrives, isGone] = [from, 0, false]
  waiting.push({ at: now + 40, message: news(from, 0) })
  const [began, clock, hands] = [now, new Clock(), new Hands(game, match)]
  /** The turns on the screen, and how often the picture stood, jumped, or took another state of the game. */
  const seen: number[] = []
  /** How many turns he was behind the server at the end of each second. */
  const behind: number[] = []
  let [stood, jumps, replaced, locked] = [0, 0, 0, 0]
  /** Cells from his camera to the start of tribe 0, where the Armageddon is, as he sees the first turn. */
  let begins: number | undefined
  const replace = match['replace'].bind(match)
  match['replace'] = isBare => {
    replaced++
    replace(isBare)
  }
  const end = now + (last - from) * TURN + 3000
  for (; now < end; now += TICK) {
    const seconds = (now - began) / 1000
    const wasGone = isGone
    isGone = gone.some(([a, b]) => seconds >= a && seconds < b)
    const closes = Math.min(last, from + Math.floor((now - began) / TURN))
    if (wasGone && !isGone) {
      match.reconnected()
      waiting.push({ at: now + 40, message: news((closed = closes), match.closed) })
    }
    while (closed < closes) {
      closed++
      arrives = Math.max(arrives, now + 40 - jitter * Math.log(1 - random(1000) / 1000))
      if (!isGone) waiting.push({ at: arrives, message: news(closed, closed + 1) })
    }
    if (isGone) waiting.length = 0
    while (waiting[0] && waiting[0].at <= now) match.hear(waiting.shift()!.message)
    // As the page does it while the picture stands still
    if (match.behind > GAP) match.work(20)
    for (const due of clock.advance(match.time(now), () => game.tickLength)) {
      if (due === SHOW_TURN) continue
      if (busy) hands.point()
      else game.point({ screen: { x: 300, y: 200 } })
      const { turn: before } = match
      const { camera_x: x, camera_y: y } = game.player
      game.tick({ ...due, controls: () => busy && hands.use() })
      // After the opening flight nobody else moves the camera, until the Armageddon
      if (!busy && before > 100 && before < STAGED.armageddon!)
        assert.deepEqual([game.player.camera_x, game.player.camera_y], [x, y])
      assert.equal(game.globals.session_flags & (WON | LOST), 0)
      assert.equal(sumOf(game.engine), sums[match.turn], `shown turn ${match.turn}`)
      assert.ok(match.turn >= before && match.turn <= match.closed)
      if (game.globals.input_lock_owners & ITS_LOCK) locked++
      if (match['wasFree']) {
        assert.ok(game.globals.session_flags & NO_PANEL)
        assert.equal(game.globals.message_count, 0)
      }
      // The camera and the water run with the clock
      if (match.turn === match.closed) assert.ok(match['pace'] <= 1)
      if (match.turn) begins ??= fromHome(game, 0)
      if (!due.turn) continue
      if (match.turn === before && before > 20 && before < last) stood++
      if (match.turn > before + 1) jumps++
      seen.push(match.turn)
      behind[Math.floor(seconds)] = closes - match.turn
    }
  }
  assert.deepEqual([match.turn, match.certainTurn, match.progress], [last, last, 1])
  assert.equal(early, 0)
  assert.ok(locked < 2, 'he keeps his camera in the Armageddon')
  // Whatever he does, the game on his screen stays the certain one
  assert.equal(replaced, jumps)
  const heard = told.filter(what => what !== 'sum')
  assert.deepEqual(heard.slice(0, -1).toSorted(), ['out 0', 'out 1', 'out 2'])
  assert.equal(heard.at(-1), 'won 3')
  assert.deepEqual([match.result, match.winners], [undefined, [3]])
  assert.equal(game.globals.player_tribe, 3)
  if (busy) assert.ok(hands.changes > 5)
  return {
    sums: told.length - heard.length,
    seen,
    behind,
    stood,
    jumps,
    last,
    voices,
    begins,
    taken,
  }
}

test('who watches from the first turn sees each of them once', { skip }, async t => {
  const { sums, seen, stood, jumps, last, voices } = await watch(t, { from: 0 })
  assert.ok(voices.own && voices.others)
  assert.deepEqual([stood, jumps], [0, 0])
  assert.equal(new Set(seen).size, last + 1)
  assert.equal(sums, Math.floor(last / 60))
})

test('who comes late begins a little behind the server', { skip }, async t => {
  for (const from of [250, 560]) {
    const { seen, stood, jumps, begins } = await watch(t, { from })
    assert.deepEqual([stood, jumps], [0, 1])
    const first = seen.find(turn => turn > 0)!
    assert.ok(first > from - 10 && first < from + 20, `${first}`)
    if (from > STAGED.armageddon!) assert.ok(begins! < 3, `${begins}`)
  }
})

test('an uneven line does not show, and a broken one takes nothing back', { skip }, async t => {
  assert.equal((await watch(t, { from: 0, jitter: 60 }, false)).stood, 0)
  // Only after the long holes the picture jumps. In the first one the Armageddon begins, and the camera goes there
  const gone: Line['gone'] = [
    [8, 9.5],
    [20, 27],
    [36, 36.4],
    [40, 44],
  ]
  const { jumps, behind, taken } = await watch(t, { from: 0, jitter: 90, gone })
  assert.deepEqual([jumps, taken], [2, 1])
  assert.ok(behind[9]! > 12 && behind[13]! < 10, `${behind}`)
})

test('with other eyes he sees what that player sees, from the same place', { skip }, async t => {
  const game = await booted(133)
  const { engine, globals } = game
  let now = 0
  const over: number[] = []
  const match = new Match(
    game,
    { map: 133, seat: -1, empty: [0, 3] },
    { now: () => now, send() {}, over: (winners = []) => over.push(...winners) }
  )
  t.after(() => match.end())
  const ticks = (count: number) => {
    for (let i = 0; i < count; i++) {
      now += TICK
      game.point({ screen: { x: 300, y: 200 } })
      match.hear(bytesOf(Math.floor(now / TURN)))
      game.tick({ turn: i % 3 === 0 })
    }
  }
  /** What happens to both games, as if somebody had ordered it. */
  const both = (act: () => void) => {
    while (match.certainTurn < match.turn) game.tick({ turn: false })
    act()
    match['copies'].certain.take()
  }
  // Before he has seen a turn, the camera goes to the home of whom he takes. Later it stays where it is
  const fly = (seat: number, count: number) => {
    match.eyes = seat
    for (let i = 0; i < count; i++) {
      game.point({ screen: { x: 300, y: 200 } })
      game.tick({ turn: false })
    }
  }
  for (const middle of [0, 3, 12, 30, 45]) {
    fly(1, middle)
    fly(2, 60)
    assert.ok(fromHome(game, 2) < 1 && !globals.draw_mode, `after ${middle} ticks`)
  }
  match.eyes = 1
  ticks(400)
  const people = [1, 2].map(seat => game.view('person', game.tribe(seat).shaman))
  const look = () => people.map(({ render_flags }) => render_flags & (SEEN_THROUGH | HIDDEN))
  both(() => people.forEach(({ address }) => engine.call('apply_invisibility', 0, address)))
  assert.deepEqual(look(), [SEEN_THROUGH, HIDDEN])
  game.player.camera_x += 4000
  game.action(STORES_PLACE)
  engine.call('add_message', 1)
  const camera = () => {
    const { camera_x, camera_y, camera_angle, flags2 } = game.player
    return [camera_x, camera_y, camera_angle, flags2 & CAMERA_PLACES]
  }
  const before = camera()
  assert.ok(before[3])
  for (const seat of [0, 3, 4, -1]) {
    match.eyes = seat
    assert.equal(match.eyes, 1)
  }
  match.eyes = 2
  ticks(1)
  assert.equal(globals.player_tribe, 2)
  assert.deepEqual(camera(), before)
  assert.deepEqual(look(), [HIDDEN, SEEN_THROUGH])
  assert.equal(globals.message_count, 0)
  assert.equal(globals.tribe_ptr, game.player.address)
  // The long hole gives him another state of the game
  now += 4000
  ticks(30)
  assert.ok(match.turn > 170)
  assert.deepEqual(camera(), before)
  assert.deepEqual(look(), [HIDDEN, SEEN_THROUGH])

  // With nobody's eyes the panel is gone, and no message comes. Then all is as before
  const showsPanel = () => !(globals.session_flags & NO_PANEL)
  assert.ok(showsPanel())
  match.eyes = undefined
  ticks(3)
  engine.call('add_message', 1)
  assert.deepEqual([match.eyes, globals.player_tribe, showsPanel()], [undefined, 2, false])
  assert.equal(globals.message_count, 0)
  assert.deepEqual(camera(), before)
  match.eyes = 2
  ticks(3)
  engine.call('add_message', 1)
  assert.deepEqual([globals.message_count, showsPanel()], [1, true])

  // Nothing of the panel or the world gets into his hand, and a click leaves nothing behind
  const { id, x, y } = people[1]!
  for (const act of [
    () => engine.call('set_pointer_tool', BUILDING_IN_HAND, game.player.address),
    () => engine.call('set_pointer_tool', SPELL_IN_HAND, game.player.address),
    () => game.mouse(MOUSE.left, true),
    () => game.mouse(MOUSE.left, false),
  ]) {
    game.point({ screen: { x: 300, y: 200 }, ground: { x, y }, person: id })
    let sounds = 0
    const stop = game.events.on('play_sound', () => sounds++)
    game.tick({ controls: () => (act(), match.give()) })
    stop()
    assert.deepEqual([globals.pointer_tool, sounds, game.waitingOrder.command], [0, 0, 0])
  }

  // The one whom he watches loses. The engine would fly to his last place, and tell that he has lost
  const { life } = people[1]!
  both(() =>
    game.each(({ address, tribe }) => {
      if (tribe === 2) engine.call('damage_person', address, -1, life, 1)
    }, PERSON)
  )
  ticks(200)
  assert.deepEqual([over, match.winners, match.eyes, globals.player_tribe], [[1], [1], 1, 1])
  assert.deepEqual(camera(), before)
  assert.equal(globals.session_flags & (WON | LOST), 0)
})

test('who watches a match from its file goes back and forward in it at once', { skip }, async t => {
  const { plan, orders, sums } = await (playing ??= play())
  const game = await booted(plan.map)
  const last = sums.length - 1
  let now = 5000
  const won: string[] = []
  const match = new Match(
    game,
    { ...plan, seat: -1 },
    { now: () => now, send() {}, over: winners => void won.push(`${winners}`) }
  )
  t.after(() => match.end())
  match.keepFrames()
  stage(game, STAGED)
  const certain = match['playCertain'].bind(match)
  let played = 0
  match['playCertain'] = () => {
    played++
    certain()
    assert.equal(sumOf(game.engine), sums[match.certainTurn], `certain turn ${match.certainTurn}`)
  }
  const clock = new Clock()
  const hear = (closed: number, after: number) =>
    match.hear(
      Uint8Array.of(
        ...bytesOf(closed),
        ...[...orders]
          .filter(([turn]) => turn > after && turn <= closed)
          .flatMap(([turn, all]) => all.flatMap(one => [...bytesOf(turn), one.seat, ...one.packet]))
      )
    )
  /** So many turns go on, and each is that of the match. */
  function goOn(turns: number) {
    const from = match.closed
    for (let i = 0; i < 4 * turns; i++, now += TICK) {
      const closed = Math.min(from + Math.floor(i / 3.33), last)
      if (closed > match.closed) hear(closed, closed)
      for (const due of clock.advance(match.time(now), () => game.tickLength)) {
        if (due === SHOW_TURN) continue
        const { turn } = match
        game.tick({ ...due, controls: () => {} })
        assert.ok(match.turn - turn <= 1 && match.turn >= turn, `from ${turn} to ${match.turn}`)
        if (match.turn === match.certainTurn)
          assert.equal(sumOf(game.engine), sums[match.turn], `turn ${match.turn}`)
      }
    }
  }
  hear(last, 0)
  for (let i = 0; i < 100 && match.behind; i++, now += TICK) {
    match.work(1000)
    for (const due of clock.advance(match.time(now), () => game.tickLength))
      if (due !== SHOW_TURN) game.tick({ ...due, controls: () => {} })
  }
  assert.deepEqual([match.turn, won.length], [last, 1])
  for (const turn of [450, 130, 131, 320, 60, 0, 500, 12]) {
    const { camera_x: x, camera_y: y } = Object.assign(game.player, { camera_x: 9000 + turn })
    played = 0
    assert.ok(match.goTo(turn))
    assert.deepEqual([match.turn, match.behind], [turn, 0])
    assert.ok(played < 60, `${played} turns to get to ${turn}`)
    assert.equal(sumOf(game.engine), sums[turn])
    assert.equal(game.asides!.size, 0)
    // Only an Armageddon takes it
    if (turn < STAGED.armageddon!)
      assert.deepEqual([game.player.camera_x, game.player.camera_y], [x, y], 'his camera stays')
    assert.equal(match.out[0], turn >= 330, `${match.out} in turn ${turn}`)
    assert.equal(match.winners, undefined)
    goOn(40)
  }
  // The winner is not one any more, and then he is again
  assert.deepEqual(won.slice(1), ['undefined'])
  goOn(700)
  assert.deepEqual([match.turn, won.length], [last, 3])
  // Where he is already he only has to play on
  assert.ok(!match.goTo(last))
})
