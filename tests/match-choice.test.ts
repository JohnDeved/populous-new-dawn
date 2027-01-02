// What a player relies on when he is quick: his orders keep their order, whom he has chosen shows at once though an
// order has to wait for its turn, and neither a better guess nor a server that stood still gets in his way.
import assert from 'node:assert/strict'
import { type TestContext, test } from 'node:test'
import type { Game } from '../bridge/game.ts'
import { Match } from '../bridge/match.ts'
import type { Records } from '../bridge/names.ts'
import { booted, skip } from './match-play.ts'

const TURN = 1000 / 12
const [PERSON, BRAVE, CHOSEN] = [1, 2, 0x80]
/** In a person: his first order. */
const ORDERS = 0x8b
/** Commands: choose only this one, one more, let go, send, cast, keep as a group. */
const [PICK, PICK_MORE, LET_GO, SEND, CAST, KEEP] = [0x7b, 0x2a, 0x1e, 0x57, 0x51, 0x46]
/** Spells, and what the own Shaman calls when she casts: her word for each spell comes from here on. */
const [BLAST, LIGHTNING, OWN_CASTS] = [2, 3, 0x74]
/** Goes to a place on the ground. */
const WALK = 3
/** The tool of the pointer when people are chosen, and when a spell is. */
const [SENDS, CASTS] = [12, 13]
/** So many turns ahead the server takes an order. */
const AHEAD = 24
/** Where the command stands in an order. */
const COMMAND = 12

const word = (value: number) => new Uint8Array(Uint32Array.of(value).buffer)
/** The turn stands first, in an order as in what the server sends. */
const turnOf = (packet: Uint8Array) =>
  new DataView(packet.buffer, packet.byteOffset).getUint32(0, true)

let booting: Promise<Game> | undefined
/** The player of tribe 0, and a stand-in for the server that gives turns to his orders as server.ts does. */
async function table(t: TestContext, ping: number) {
  const game = await (booting ??= booted(80))
  let now = 0
  const [up, down]: { packet: Uint8Array; at: number }[][] = [[], []]
  /** The turn that each order has asked for, and the one that it got. */
  const [asked, got]: number[][] = [[], []]
  const match = new Match(
    game,
    { map: 80, seat: 0 },
    {
      now: () => now,
      send(packet) {
        if (packet.length !== 15) return
        asked.push(turnOf(packet))
        up!.push({ packet, at: arrives() })
      },
    }
  )
  t.after(() => match.end())
  match.measured(ping)
  match.slice = 1000
  let [closed, began, last, stopped, broken, next] = [0, 0, 0, 0, 0, 0]
  let parts: { many: number; at: number }[] = []
  const arrives = () => Math.max(now, broken) + ping / 2
  const tell = (...order: number[]) => {
    while (parts[0] && (!parts[0].many || now > parts[0].at)) parts.shift()
    const at = parts[0] ? parts[0].at + ping / 2 : arrives()
    if (parts[0]) parts[0].many--
    down!.push({ packet: Uint8Array.from([...word(closed), ...order]), at })
  }
  /** A millisecond of the server and of the line. */
  function step() {
    now++
    if (now > stopped) {
      for (; up![0] && up![0].at <= now;) {
        const { packet } = up!.shift()!
        last = Math.max(closed + 1, last, Math.min(turnOf(packet), closed + AHEAD))
        got.push(last)
        tell(...word(last), 0, ...packet)
      }
      if (now - began >= (closed + 1) * TURN) {
        closed++
        tell()
      }
    }
    for (; down![0] && down![0].at <= now;) match.hear(down!.shift()!.packet)
  }
  /** Until the next turn of the page, and when that is. `reads` is where the engine reads its input. */
  function turn(reads = () => {}) {
    do step()
    while (match.time(now) < next)
    next += TURN
    game.tick({ turn: true, controls: reads })
    return now
  }
  for (let i = 0; i < 40; i++) turn()
  const people: Records['person'][] = []
  game.each(({ address, model, tribe }) => {
    if (model === BRAVE && !tribe) people.push(game.view('person', address))
  }, PERSON)
  return {
    game,
    match,
    turn,
    asked,
    got,
    people: people as [Records['person'], Records['person'], Records['person']],
    chosen: () => people.filter(one => one.selection_flags & CHOSEN).map(one => one.id),
    order(command: number, what: number, whom: number) {
      game.order(command, what, whom)
      match.give()
    },
    /** The line has become slower, so an order has to wait two turns. */
    slower: () => void (match.trip += 2 * TURN),
    /** All that is on its way to the server is lost. */
    lose: () => void up!.splice(0),
    /** For so long nothing gets through, and then all comes at once. Or in parts: how many, and how much later. */
    hole(time: number, ...later: [many: number, after: number][]) {
      broken = now + time
      parts = later.map(([many, after]) => ({ many, at: broken + after }))
    },
    /** The server stands still for so long, and goes on from there. Plays until the page is sure of it. */
    stop(time: number, reads?: () => void) {
      stopped = now + time
      began += time
      const heard = stopped + ping / 2 + 8 * TURN
      for (let at = now; at < heard; at = turn(at < stopped - 2 * TURN ? reads : undefined));
    },
  }
}

test('one is sent and others are chosen before the first one goes', { skip }, async t => {
  const { asked, chosen, game, match, order, people, slower, turn } = await table(t, 100)
  const { globals, player } = game
  const [first, second, third] = people
  turn(() => {
    slower()
    order(PICK, 0, first.id)
    assert.deepEqual(chosen(), [first.id])
    assert.equal(globals.pointer_tool, SENDS)
  })
  // That counts now
  for (let i = 0; i < 5; i++) turn()
  assert.deepEqual(chosen(), [first.id])
  turn(() => {
    slower()
    order(SEND, WALK, ((first.x >> 8) & 0xfe) | ((first.y + 3000) & 0xfe00))
    assert.deepEqual([chosen(), globals.pointer_tool], [[], 0])
    order(PICK, 0, second.id)
    order(PICK_MORE, 0, third.id)
    assert.deepEqual([chosen(), player.selected_count], [[second.id, third.id], 2])
    // And he takes a spell in the hand
    game.engine.call('set_pointer_tool', CASTS, player.address)
  })
  assert.equal(asked.length, 4)
  const orders = () =>
    [first, second, third].map(one => game.engine.data.getUint16(one.address + ORDERS, true) > 0)
  assert.deepEqual(orders(), [false, false, false])
  // Before the server has said anything
  for (let i = 0; i < 2; i++) turn()
  assert.deepEqual(orders(), [true, false, false])
  assert.ok(!match['choice'].isEarly, 'what he sees is what counts')
  assert.deepEqual([chosen(), player.selected_count], [[second.id, third.id], 2])
  assert.equal(globals.pointer_tool, CASTS)
})

test('a cast that waits is called out once, and its shot is gone at once', { skip }, async t => {
  const { game, lose, match, order, slower, turn } = await table(t, 100)
  const { engine } = game
  engine.call('enable_spell', BLAST, 0)
  engine.call('set_spell_stock', 0, BLAST, 3)
  const she = game.view('person', game.player.shaman)
  const cast = () => order(CAST, (BLAST << 27) | (she.id << 16), she.x | (she.y << 16))
  let calls = 0
  game.events.on('play_sound', (_, sound) => void (sound === OWN_CASTS + BLAST && calls++))
  const stock = () => engine.call('get_spell_stock', 0, BLAST) - Number(game.waitingCast === BLAST)
  const before = match.turn
  turn(() => {
    slower()
    cast()
    assert.deepEqual([calls, stock(), game.waitingCast], [1, 2, BLAST])
    cast()
  })
  while (match.turn < before + 20) {
    turn()
    assert.equal(stock(), 2)
  }
  assert.deepEqual([calls, game.waitingCast], [1, 0])
  // It never gets to the server
  turn(() => {
    slower()
    cast()
  })
  assert.equal(calls, 2)
  lose()
  match['forget'](() => true)
  for (let i = 0; i < 10; i++) turn()
  assert.equal(stock(), 2)
})

test('a cast that waits is called out with the word of its spell', { skip }, async t => {
  const { game, match, order, slower, turn } = await table(t, 100)
  game.engine.call('enable_spell', LIGHTNING, 0)
  game.engine.call('set_spell_stock', 0, LIGHTNING, 3)
  const she = game.view('person', game.player.shaman)
  const words: number[] = []
  game.events.on('play_sound', (whose, cue) => void (whose === she.address && words.push(cue!)))
  const before = match.turn
  turn(() => {
    slower()
    order(CAST, (LIGHTNING << 27) | (she.id << 16), (she.x + 1500) | (she.y << 16))
    assert.deepEqual(words, [OWN_CASTS + LIGHTNING])
  })
  while (match.turn < before + 6) turn()
  assert.deepEqual(words, [OWN_CASTS + LIGHTNING])
})

test('who was chosen by a lost order is not chosen any more', { skip }, async t => {
  const { chosen, lose, match, order, people, slower, turn } = await table(t, 250)
  const [first, second] = people
  turn(() => {
    slower()
    order(PICK, 0, first.id)
  })
  lose()
  for (let i = 0; i < 4; i++) turn()
  assert.deepEqual(chosen(), [first.id])
  match['forget'](() => true)
  // It waits while the match goes back
  turn(() => order(PICK_MORE, 0, second.id))
  for (let i = 0; i < 8; i++) turn()
  assert.deepEqual(chosen(), [second.id])
})

test('who was let go by a lost order can be sent with the next click', { skip }, async t => {
  const { chosen, game, lose, match, order, people, slower, turn } = await table(t, 250)
  const [first] = people
  const { address } = game.player
  // The order has counted in a guess already, or still waits
  for (const waits of [false, true])
    for (const later of [0, 6]) {
      turn(() => order(PICK, 0, first.id))
      for (let i = 0; i < 12; i++) turn()
      // The right button
      turn(() => {
        if (waits) slower()
        order(LET_GO, 0, 0)
        game.engine.call('set_pointer_tool', 0, address)
      })
      lose()
      for (let i = 0; i < later; i++) turn()
      assert.deepEqual([chosen(), game.globals.pointer_tool], [[], 0])
      match['forget'](() => true)
      for (let i = 0; i < 24; i++) {
        turn()
        // With a full hand and nobody chosen the engine would let go once more
        assert.equal(game.globals.pointer_tool, chosen().length ? SENDS : 0)
      }
      assert.deepEqual(chosen(), [first.id])
    }
})

test(
  'a hand that was empty beside chosen people stays empty when a better guess comes',
  { skip },
  async t => {
    const { chosen, game, lose, match, order, people, turn } = await table(t, 250)
    const [first, second] = people
    turn(() => order(PICK, 0, first.id))
    for (let i = 0; i < 12; i++) turn()
    const replace = match['replace'].bind(match)
    let back = 0
    match['replace'] = isBare => (back++, replace(isBare))
    turn(() => order(PICK_MORE, 0, second.id))
    lose()
    // The engine leaves it so after a right click on the map with a building in the hand
    game.globals.pointer_tool = 0
    match['forget'](() => true)
    for (let i = 0; i < 24; i++) {
      turn()
      assert.equal(game.globals.pointer_tool, 0)
    }
    assert.deepEqual(chosen(), [first.id])
    assert.ok(back)
  }
)

test('no order overtakes an older one', { skip }, async t => {
  const { asked, got, match, order, people, slower, turn } = await table(t, 250)
  turn(() => {
    slower()
    order(PICK, 0, people[0].id)
    assert.ok(asked[0]! > match.turn + 1, 'it waits')
    // The line is quicker now
    match.trip = 60
    order(PICK, 0, people[1].id)
  })
  assert.equal(asked[1], asked[0])
  for (let i = 0; i < 8; i++) turn()
  assert.deepEqual(got, asked)
  // The server has given an order a later turn than it asked for
  const later = [...word(match.turn + 6), ...new Uint8Array(16)]
  match.hear(Uint8Array.from([...word(match.closed), ...later]))
  turn(() => {
    order(PICK, 0, people[2].id)
    assert.equal(asked[2], match.turn + 6)
  })
})

test('an order that the server moves is not carried out twice', { skip }, async t => {
  // The page has time to work on a better guess, or not for a while
  for (const [ping, late, moved, slice] of [
    [20, 40, 1, 1000],
    [40, 140, 2, 0],
  ] as const) {
    const { asked, chosen, got, hole, match, order, people, turn } = await table(t, ping)
    // The same order again would let go of him
    turn(() => {
      hole(late)
      order(PICK_MORE, 0, people[0].id)
      match.slice = slice
    })
    turn(() => order(KEEP, 1, 0))
    for (let i = 0; i < 12; i++) {
      if (i === 6) match.slice = 1000
      turn(() => assert.deepEqual(chosen(), [people[0].id]))
    }
    assert.equal(got[0], asked[0]! + moved)
    assert.equal(asked.length, 2, 'the engine lets go of nobody by itself')
    match.end()
  }
})

test('two equal orders of somebody else in two turns both happen', { skip }, async t => {
  const { game, match, turn } = await table(t, 60)
  const happened: number[] = []
  const mod = game.mod('counts')
  t.after(() => mod.remove())
  mod.hook('process_tribe_cmd', {
    before: () => void (match['plays'] === 'shown' && happened.push(match['turnNow'])),
  })
  const next = match.turn + 1
  const [ofSeat1, packet] = [1, new Uint8Array(15)]
  packet[COMMAND] = KEEP
  const later = [next, next + 1].flatMap(when => [...word(when), ofSeat1, ...packet])
  match.hear(Uint8Array.from([...word(match.closed), ...later]))
  for (let i = 0; i < 6; i++) turn()
  assert.deepEqual(happened, [next, next + 1])
})

test('two equal orders in a turn both happen', { skip }, async t => {
  const { game, match, order, people, turn } = await table(t, 60)
  let happened = 0
  const mod = game.mod('counts')
  t.after(() => mod.remove())
  mod.hook('process_tribe_cmd', { before: () => void (match['plays'] === 'shown' && happened++) })
  turn(() => {
    for (const times of [1, 2]) {
      order(PICK, 0, people[0].id)
      assert.equal(happened, times)
    }
  })
  for (let i = 0; i < 8; i++) turn()
  assert.equal(happened, 2)
})

test('a spell in the hand stays there when a better guess comes', { skip }, async t => {
  const { game, match, order, people, turn } = await table(t, 60)
  turn(() => {
    order(PICK, 0, people[0].id)
    game.engine.call('set_pointer_tool', CASTS, game.player.address)
    match['shown'].wrong = true
  })
  assert.ok(!match['shown'].wrong)
  assert.equal(game.globals.pointer_tool, CASTS)
})

test('after the server has stood still the game is in time again', { skip }, async t => {
  for (const [stops, clicks] of [
    [2000, false],
    [5000, false],
    [5000, true],
  ] as const) {
    const { asked, got, match, order, people, stop, turn } = await table(t, 60)
    const click = () => {
      order(PICK, 0, people[0].id)
      assert.ok(asked.at(-1)! <= match.turn + 1, `${asked.at(-1)} in turn ${match.turn}`)
    }
    stop(stops, clicks ? click : undefined)
    // Those of before have a turn that he has seen
    if (clicks) for (let i = 0; i < 20; i++) turn()
    for (let i = 0; i < 30; i++)
      turn(() => {
        click()
        assert.ok(match.turn <= match.closed + 3, `turn ${match.turn}, ${match.closed} closed`)
      })
    for (let i = 0; i < 4; i++) turn()
    assert.deepEqual(got.slice(-30), asked.slice(-30))
    match.end()
  }
})

test('after a hole in the line an order waits no longer than before', { skip }, async t => {
  const { asked, hole, match, order, people, turn } = await table(t, 60)
  hole(900)
  for (let i = 0; i < 40; i++)
    turn(() => {
      order(PICK, 0, people[0].id)
      assert.equal(asked.at(-1), match.turn + 1)
    })
  assert.ok(match.trip < 60 + TURN, `${match.trip} ms`)
})

test(
  'the picture does not go back when news come in parts after a hole in the line',
  { skip },
  async t => {
    const all = Infinity
    for (const [ping, time, ...parts] of [
      [60, 1200, [1, 0], [all, 60]],
      [250, 1500, [1, 0], [2, 250], [all, 500]],
      [60, 1500, [5, 0], [all, 100]],
      [60, 2700, [22, 0], [4, 100], [all, 200]],
    ] as [number, number, ...[number, number][]][]) {
      const { hole, match, turn } = await table(t, ping)
      // The second one is a hole like the first one
      for (let i = 0; i < 80; i++) {
        if (i % 40 === 0) hole(time, ...parts)
        const before = match.turn
        turn()
        assert.ok(match.turn >= before, `from ${before} to ${match.turn}, ${time} ms`)
      }
      assert.ok(match.closed > 110)
      match.end()
    }
  }
)
