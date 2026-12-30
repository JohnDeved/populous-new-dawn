// One player of a match, and by hand what his clock and the server say: what happens to his orders when they are
// in time, late, or never arrive, and what he sees when the server is silent or his guess was wrong.
import assert from 'node:assert/strict'
import { type TestContext, test } from 'node:test'
import type { Game } from '../bridge/game.ts'
import { GAP, Match } from '../bridge/match.ts'
import { NETWORK } from '../bridge/match-start.ts'
import { sumOf } from '../bridge/match-sum.ts'
import type { Records } from '../bridge/names.ts'
import { BUILDING_IN_HAND, IMPROVED, PAUSED, WON } from '../bridge/situation.ts'
import { booted, skip } from './match-play.ts'

const TURN = 1000 / 12
/** Classes of objects, a model of the first, and one of the last. */
const [PERSON, PLAN, HELPER, BRAVE, POST] = [1, 9, 10, 2, 16]
/** Commands: build, choose only this one, one more, send, leave (only the server), end of a level, pause, guard post. */
const [BUILD, PICK, PICK_MORE, SEND, GONE, END, PAUSE, PLACE_POST] = [
  0x0e, 0x7b, 0x2a, 0x57, 0x1c, 0x0c, 0x1d, 0x62,
]
/** The guard post among the buildings of the panel. */
const POST_ENTRY = 16
/** Shift and a click on a guard post. */
const REMOVES_POST = 0x7a
/** The bytes of an object after its places in lists. */
const [CONTENT, OBJECT] = [0x26, 179]
/** Goes to a place on the ground. */
const WALK = 3
type Order = readonly [seat: number, command: number, first: number, second: number]

/** An order as the server sends it, with its turn and seat. */
function record(turn: number, seat: number, packet: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(20)
  new DataView(bytes.buffer).setUint32(0, turn, true)
  bytes[4] = seat
  bytes.set(packet, 5)
  return bytes
}

let booting: Promise<Game> | undefined
/** The player of tribe 0 in a match of two. One game does for all of these tests, one after the other. */
async function table(t: TestContext) {
  const game = await (booting ??= booted())
  let now = 1000
  const sent: Uint8Array[] = []
  const told: string[] = []
  const match = new Match(
    game,
    { map: 80, seat: 0 },
    {
      now: () => now,
      send: bytes => sent.push(bytes),
      ended: result => told.push(result),
      out: seat => told.push(`out ${seat}`),
      died: ({ seat }) => told.push(`died ${seat}`),
    }
  )
  t.after(() => match.end())
  match.measured(100)
  // However busy this computer is, a better guess is there in one tick
  match.slice = 1000
  return {
    game,
    match,
    sent,
    told,
    /** Orders that have gone to the server, without the sums. */
    orders: () => sent.filter(({ length }) => length === 15),
    wait: (time: number) => (now += time),
    /** The server says how many turns are closed, and tells orders. */
    server(closed: number, ...records: Uint8Array[]) {
      match.hear(
        Uint8Array.from([
          ...new Uint8Array(Uint32Array.of(closed).buffer),
          ...records.flatMap(one => [...one]),
        ])
      )
    },
    /** The order of another player. */
    other(turn: number, ...[seat, command, first, second]: Order) {
      const packet = new Uint8Array(15)
      const view = new DataView(packet.buffer)
      view.setUint32(0, turn, true)
      view.setUint32(4, first, true)
      view.setUint32(8, second, true)
      packet[12] = command
      return record(turn, seat, packet)
    },
    /** A turn of the page, 83 ms after the last one. `reads` is where the engine reads its input. */
    turn(reads = () => {}) {
      now += TURN
      game.tick({ turn: true, controls: reads })
    },
    order(...[command, first, second]: [number, number, number]) {
      game.order(command, first, second)
      match.give()
    },
    /** Play once more what is not certain, though nothing was wrong. */
    goBack() {
      match['shown'].wrong = true
      match.work(1000, true)
      assert.ok(!match['shown'].wrong)
    },
    plans(seat = 0) {
      let count = 0
      game.each(({ tribe }) => void (tribe === seat && count++), PLAN)
      return count
    },
    braves(seat = 0) {
      const all: Records['object'][] = []
      game.each(one => void (one.tribe === seat && one.model === BRAVE && all.push(one)), PERSON)
      return all
    },
    posts() {
      const all: Records['object'][] = []
      game.each(one => void (one.model === POST && all.push(one)), HELPER)
      return all
    },
    /** A cell where the tribe can build a hut. */
    place(seat = 0) {
      const { start_x, start_y } = game.tribe(seat)
      for (let i = 0; i < 1600; i++) {
        const x = (start_x + ((i % 40) - 20) * 512) & 0xffff
        const y = (start_y + (Math.floor(i / 40) - 20) * 512) & 0xffff
        const cell = ((x >> 8) & 0xfe) | (y & 0xfe00)
        if (game.engine.call('can_place_building', cell, 1, 0, seat)) return cell
      }
      throw new Error('no place')
    },
  }
}
type Table = Awaited<ReturnType<typeof table>>
/** So many turns with a server that closes each two turns after the player has seen it. */
function play({ server, turn, match }: Table, turns: number): void {
  for (let i = 0; i < turns; i++) {
    turn()
    server(Math.max(0, match.turn - 2))
  }
}

test('an order happens at once, and counts in the turn in which it was seen', { skip }, async t => {
  const it = await table(t)
  const { match, order, orders, place, plans, server, turn } = it
  play(it, 30)
  const seen = match.turn
  turn(() => {
    order(BUILD, 1, place())
    assert.equal(plans(), 1)
  })
  assert.equal(orders().length, 1)
  const wanted = new DataView(orders()[0]!.buffer).getUint32(0, true)
  assert.equal(wanted, seen + 1)
  server(seen, record(wanted, 0, orders()[0]!))
  play(it, 5)
  assert.ok(match.certainTurn > wanted)
  assert.equal(plans(), 1)
  assert.equal(match.turn, seen + 6)
})

test('people are chosen and sent in one turn', { skip }, async t => {
  const it = await table(t)
  const { braves, game, match, order, orders, place, server, turn } = it
  play(it, 40)
  const three = braves().slice(0, 3)
  const from = three.map(({ x, y }) => [x, y])
  turn(() => {
    three.forEach(({ id }, i) => order(i ? PICK_MORE : PICK, 0, id))
    assert.equal(game.player.selected_count, 3)
    order(SEND, WALK, place())
  })
  assert.equal(orders().length, 4)
  server(match.turn - 1, ...orders().map(packet => record(match.turn, 0, packet)))
  play(it, 12)
  three.forEach(({ x, y }, i) => assert.notDeepEqual([x, y], from[i]))
})

test('an order that never comes back vanishes', { skip }, async t => {
  const it = await table(t)
  const { order, place, plans, turn } = it
  play(it, 10)
  turn(() => order(BUILD, 1, place()))
  play(it, 40)
  assert.equal(plans(), 1)
  play(it, 12)
  assert.equal(plans(), 0)
})

test(
  'a new line tells again what is not closed, and what it does not tell is gone',
  { skip },
  async t => {
    const it = await table(t)
    const { match, order, orders, other, place, plans, server, turn } = it
    play(it, 20)
    // The other player's comes again, the first own one never does, and the second one later
    const theirs = other(match.turn + 3, 1, BUILD, 1, place(1))
    server(match.closed, theirs)
    turn(() => order(BUILD, 1, place()))
    play(it, 1)
    assert.equal(plans(), 1)
    match.reconnected()
    server(match.closed)
    play(it, 1)
    assert.equal(plans(), 0)
    turn(() => order(BUILD, 1, place()))
    server(match.closed, theirs, record(match.turn, 0, orders()[1]!))
    play(it, 8)
    assert.deepEqual([plans(0), plans(1)], [1, 1])
  }
)

test('without news the game runs on for a while, and stands still', { skip }, async t => {
  const it = await table(t)
  const { game, match, server, turn } = it
  play(it, 10)
  const { closed } = match
  for (let i = 0; i < 40; i++) turn()
  assert.equal(match.turn, closed + 20)
  assert.ok(match.waits)
  const before = sumOf(game.engine)
  turn()
  assert.equal(sumOf(game.engine), before)
  // All at once, and no picture between the last one and now
  server(closed + 44)
  assert.ok(match.behind > GAP - 5)
  const seen = [match.turn]
  for (let i = 0; i < 20; i++) {
    turn()
    match.work()
    server(closed + 45 + i)
    if (match.turn !== seen.at(-1)) seen.push(match.turn)
  }
  assert.equal(match.behind, 0)
  assert.ok(seen[1]! > closed + 40, `${seen}`)
  assert.ok(
    seen.slice(2).every((one, i) => one === seen[i + 1]! + 1),
    `${seen}`
  )
})

test('what the others do is told once, also when nobody foresaw it', { skip }, async t => {
  const it = await table(t)
  const { game, match, other, place, plans, server } = it
  let turns = 0
  // The engine say something in the turn after the other one has begun to build
  const mod = game.mod('says')
  mod.hook('step_countdown', {
    before: () => {
      if (!plans(1) || game.state.order_turn !== late + 2) return
      turns++
      game.engine.call('add_message', 1)
      game.engine.call('play_sound', 0, 0x2a, 0)
    },
  })
  t.after(() => mod.remove())
  let sounds = 0
  t.after(game.events.on('play_sound', (_, sound) => sound === 0x2a && sounds++))
  play(it, 20)
  const late = match.turn - 1
  const messages = game.globals.message_count
  server(late - 1, other(late, 1, BUILD, 1, place(1)))
  play(it, 1)
  assert.equal(plans(1), 1)
  play(it, 10)
  assert.ok(turns > 1)
  assert.deepEqual([game.globals.message_count - messages, sounds], [1, 1])
})

test('the building in hand stays in hand while the match goes back', { skip }, async t => {
  const it = await table(t)
  const { game, match, other, place, plans, server } = it
  play(it, 10)
  const { globals, engine } = game
  globals.preview_menu_entry = 0
  engine.call('set_pointer_tool', BUILDING_IN_HAND, game.player.address)
  play(it, 3)
  server(match.turn - 2, other(match.turn - 1, 1, BUILD, 1, place(1)))
  play(it, 6)
  assert.equal(plans(1), 1)
  assert.equal(globals.pointer_tool, BUILDING_IN_HAND)
  assert.equal(globals.preview_menu_entry, 0)
})

test('to go back changes nothing that the player sees', { skip }, async t => {
  const { braves, game, goBack, match, posts, server, turn } = await table(t)
  const { globals, player, engine } = game
  const { start_x, start_y } = player
  const point = () =>
    game.point({ screen: { x: 300, y: 200 }, ground: { x: (start_x + 1024) & 0xffff, y: start_y } })
  for (let i = 0; i < 60; i++) {
    if (i === 40) {
      globals.preview_menu_entry = POST_ENTRY
      engine.call('set_pointer_tool', BUILDING_IN_HAND, player.address)
    }
    point()
    turn()
    server(Math.max(0, match.turn - 5))
    // Pictures move in the ticks between
    point()
    game.tick()
  }
  engine.borrow(4, at => engine.call('open_info_panel', braves()[0]!.address, at))
  player.camera_x += 4000
  const look = () => {
    const people: Uint8Array[] = []
    game.each(
      ({ address }) => void people.push(engine.bytes.slice(address + CONTENT, address + OBJECT)),
      PERSON
    )
    const panels = game.list('info_panels', 'info_panel').filter(({ used }) => used)
    const { camera_x, camera_y, camera_angle } = player
    return {
      people,
      panels: panels.map(({ object, phase }) => [object, phase]),
      camera: [camera_x, camera_y, camera_angle],
      posts: posts().map(({ x, y }) => [x, y]),
    }
  }
  const before = look()
  assert.deepEqual([before.panels.length, before.posts.length], [1, 1])
  goBack()
  assert.deepEqual(look(), before)
  // The one in hand is still that one, and goes with the hand
  assert.equal(globals.guard_post_preview, posts()[0]!.address)
  engine.call('set_pointer_tool', 0, player.address)
  goBack()
  assert.equal(posts().length, 0)
})

test('a game on the screen that is not the certain one is put right', { skip }, async t => {
  const it = await table(t)
  play(it, 20)
  const other = it.game.tribe(1)
  other.mana += 1e6
  play(it, 6)
  assert.ok(other.mana < 1e6)
})

test('what a wrong guess tells never happens', { skip }, async t => {
  const it = await table(t)
  const { braves, game, match, other, place, plans, server, told } = it
  play(it, 20)
  const late = match.turn - 1
  // As long as nobody knows that the other one builds, his people die and the match is won
  const mod = game.mod('guesses')
  let deaths = 0
  mod.hook('step_countdown', {
    before: () => {
      if (plans(1) || game.state.order_turn !== late + 3) return
      game.engine.call('damage_person', braves(1)[0]!.address, -1, 30000, 0)
      game.engine.call('add_message', 1)
      game.globals.session_flags |= WON
    },
  })
  t.after(() => mod.remove())
  mod.hook('enter_dying_state', { before: () => void deaths++ })
  const { message_count: messages } = game.globals
  it.turn()
  it.turn()
  assert.equal(deaths, 1)
  assert.equal(game.globals.session_flags & WON, 0)
  server(late - 1, other(late, 1, BUILD, 1, place(1)))
  play(it, 10)
  assert.ok(match.certainTurn > late + 2)
  assert.equal(deaths, 1)
  assert.equal(game.globals.message_count, messages)
  assert.deepEqual([told, match.result], [[], undefined])
})

test('only an order stops the game, and one lets it go on', { skip }, async t => {
  const it = await table(t)
  const { game, goBack, match, order, orders, server, turn } = it
  const moves = (turns = 4) => {
    const before = sumOf(game.engine)
    play(it, turns)
    return sumOf(game.engine) !== before
  }
  /** The game stands, and the line that says so shows. */
  const isPaused = () =>
    [game.globals.session_flags, game.globals.status_flags].map(flags => (flags & PAUSED) !== 0)
  play(it, 20)
  // As the opening camera does it
  game.globals.session_flags |= PAUSED
  assert.ok(moves(1))
  for (const stands of [true, false]) {
    turn(() => order(PAUSE, 0, 0))
    server(match.turn - 1, record(match.turn, 0, orders().at(-1)!))
    assert.deepEqual(isPaused(), [stands, stands])
    // Once from a turn before the order, and once from one after it
    for (let i = 0; i < 2; i++) {
      goBack()
      assert.deepEqual(isPaused(), [stands, stands])
      assert.equal(moves(), !stands)
    }
  }
  // On the screen it goes on already when the pause becomes certain
  for (let i = 0; i < 2; i++) turn(() => order(PAUSE, 0, 0))
  const [stops, goes] = orders().slice(-2) as [Uint8Array, Uint8Array]
  server(match.turn - 1, record(match.turn - 1, 0, stops), record(match.turn, 0, goes))
  match.work()
  assert.equal(match.certainTurn, match.turn - 1)
  assert.deepEqual(isPaused(), [false, false])
  // And when another player stops it, which nobody foresaw
  server(match.turn - 1, it.other(match.turn, 1, PAUSE, 0, 0))
  goBack()
  assert.deepEqual(isPaused(), [true, true])
})

test(
  'the clock runs slower when orders come too early, and faster when late',
  { skip },
  async t => {
    const { match, server, turn } = await table(t)
    let real = 0
    const second = () => {
      const from = match.time(real)
      return match.time((real += 1000)) - from
    }
    const ahead = (turns: number) => {
      for (let i = 0; i < 20; i++) {
        turn()
        server(Math.max(0, match.turn - turns))
      }
    }
    assert.equal(second(), 1000)
    ahead(8)
    assert.ok(second() < 1000)
    ahead(1)
    assert.ok(second() > 1000)
  }
)

test('a guard post that the player takes away stays away', { skip }, async t => {
  const it = await table(t)
  const { game, goBack, match, order, orders, posts, server, turn } = it
  play(it, 40)
  const { start_x, start_y } = game.player
  for (let i = 0; !posts().length; i++) {
    const cell = (((start_x >> 8) + 2 * i) & 0xfe) | (start_y & 0xfe00)
    turn(() => order(PLACE_POST, 0, cell))
    server(match.turn - 1, record(match.turn, 0, orders().at(-1)!))
  }
  play(it, 5)
  const [{ id }] = posts() as [Records['object']]
  turn(() => {
    game.globals.hovered_model = id
    game.action(REMOVES_POST)
  })
  for (let i = 0; i < 8; i++) {
    assert.equal(posts().length, 0)
    goBack()
    play(it, 1)
  }
})

test('the last one who is left has won, as soon as it is certain', { skip }, async t => {
  const it = await table(t)
  const { match, other, server, told, turn } = it
  play(it, 10)
  const gone = match.turn + 2
  server(match.closed, other(gone, 1, GONE, 4, 0))
  for (let i = 0; i < 6; i++) turn()
  assert.deepEqual([told, match.result], [[], undefined])
  for (let i = 0; i < 400 && !match.result; i++) {
    turn()
    server(match.turn - 2)
  }
  assert.equal(match.result, 'won')
  assert.ok(match.out[1] && !match.out[0])
  assert.equal(told.filter(what => what === 'won').length, 1)
  assert.equal(told.filter(what => what === 'out 1').length, 1)
})

test('played again from the start it is the same game', { skip }, async t => {
  const it = await table(t)
  const { match, order, orders, place, sent, server, turn } = it
  play(it, 30)
  turn(() => order(BUILD, 1, place()))
  server(match.turn - 1, record(match.turn, 0, orders()[0]!))
  play(it, 90)
  server(match.turn)
  match.work(1000)
  // Something is wrong in memory
  match['copies'].certain.image[0]!.content[0]! ^= 1
  match.again()
  assert.equal(match.certainTurn, 0)
  match.work(1000)
  assert.equal(match.certainTurn, match.closed)
  const sums = sent.filter(({ length }) => length === 8)
  // Of turn 60, of turn 120, and of that one again
  assert.equal(sums.length, 3)
  assert.deepEqual(sums[2], sums[1])
})

test(
  'played again from the start nothing is told twice, and the settings stay',
  { skip },
  async t => {
    const it = await table(t)
    const { braves, game, match, server, told } = it
    const mod = game.mod('kills')
    mod.hook('step_countdown', {
      before: () => {
        if (game.state.order_turn !== 40) return
        game.engine.call('damage_person', braves(1)[0]!.address, -1, 30000, 0)
        game.engine.call('play_sound', 0, 0x2a, 0)
      },
    })
    t.after(() => mod.remove())
    let sounds = 0
    t.after(game.events.on('play_sound', (_, sound) => sound === 0x2a && sounds++))
    play(it, 45)
    game.globals.screen_width = 1920
    server(match.turn)
    match.work(1000)
    assert.deepEqual([told, sounds], [['died 1'], 1])
    match.again()
    assert.equal(match.certainTurn, 0)
    play(it, 5)
    assert.ok(match.certainTurn > 45)
    assert.deepEqual([told, sounds], [['died 1'], 1])
    assert.equal(game.globals.screen_width, 1920)
  }
)

test('a long gap is played in slices, also after many guesses in vain', { skip }, async t => {
  const { match, other, server } = await table(t)
  for (let i = 1; i <= 100; i++) {
    server(i, other(i + 1, 1, PICK, 0, 1))
    match.work()
  }
  server(20_000)
  match.work(5)
  assert.ok(match.certainTurn < 2000, `${match.certainTurn}`)
})

test('a mission after a match is a mission as always', { skip }, async t => {
  const it = await table(t)
  const { game, match } = it
  play(it, 5)
  match.end()
  game.start(5, 'single')
  assert.equal(game.globals.session_flags & NETWORK, 0)
  assert.equal(game.globals.session_flags_2 & IMPROVED, 0)
})

test('nobody can end the level for all', { skip }, async t => {
  const it = await table(t)
  play(it, 5)
  it.turn(() => it.order(END, 3, 0))
  assert.equal(it.orders().length, 0)
  assert.equal(it.game.waitingOrder.command, 0)
})
