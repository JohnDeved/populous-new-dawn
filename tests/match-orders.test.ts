// One player of a match, and by hand what his clock and the server say: what happens to his orders when they are
// in time, late, or never arrive, and what he sees when the server is silent or his guess was wrong.
import assert from 'node:assert/strict'
import { type TestContext, test } from 'node:test'
import { HEAP } from '../bridge/engine.ts'
import type { Game } from '../bridge/game.ts'
import { MOUSE, type Pointed } from '../bridge/input.ts'
import { GAP, Match } from '../bridge/match.ts'
import { mayGive } from '../bridge/match-orders.ts'
import { sumOf } from '../bridge/match-sum.ts'
import type { Records } from '../bridge/names.ts'
import {
  BUILDING_IN_HAND,
  IMPROVED,
  LOCKED,
  NETWORK,
  NO_PANEL,
  NO_PLACE,
  PAUSED,
  SKY,
  WON,
} from '../bridge/situation.ts'
import { booted, files, skip } from './match-play.ts'

const TURN = 1000 / 12
/** Classes of objects, two models of the first, and one of the last. */
const [PERSON, BUILDING, VEHICLE, PLAN, HELPER, BRAVE, SPY, POST] = [1, 2, 4, 9, 10, 2, 5, 16]
const [SCENERY, TREE, STONE_HEAD, BOAT, BALLOON] = [5, 1, 9, 1, 3]
/** Commands: build, choose only this one, one more, send, leave (only the server), end of a level, pause, guard post. */
const [BUILD, PICK, PICK_MORE, SEND, GONE, END, PAUSE, PLACE_POST, CAST] = [
  0x0e, 0x7b, 0x2a, 0x57, 0x1c, 0x0c, 0x1d, 0x62, 0x51,
]
/** Choose those in a box, and nobody. */
const [BOX, LET_GO] = [0x6d, 0x1e]
/** The guard post among the buildings of the panel. */
const POST_ENTRY = 16
/** Shift and a click on a guard post. */
const REMOVES_POST = 0x7a
/** The bytes of an object after its places in lists. */
const [CONTENT, OBJECT] = [0x26, 179]
/** Where the program's data begins, and in it the objects. */
const [DATA, OBJECTS] = [0x580000, 0x89d178 + 0x432b0]
/** Class of a spell that has been cast, and the model of the last one. */
const [SPELL, ARMAGEDDON] = [11, 18]
/** An arrow key. */
const UP = 0xc8
/** Goes to a place on the ground, and attacks somebody. */
const [WALK, ATTACK] = [3, 0x1c]
/** Goes into his building, attacks one, chops a tree, boards a boat or balloon, and prays. */
const [ENTER, RAID, CHOP, BOARD, PRAY] = [8, 0x13, 7, 0x16, 0x1b]
/** Bit of `load_level_flags`: what is under the pointer decides the order. */
const HAS_CHOSEN = 0x20000
/** And there: the view shakes with the next picture. */
const SHAKES = 0x40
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
  const game = await (booting ??= booted(80))
  // As on a new page. Whoever has chosen somebody once has it for good, also in the next match
  game.globals.load_level_flags &= ~HAS_CHOSEN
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
    /** Something new of a tribe, so far from its start. */
    create(kind: number, model: number, seat: number, right: number) {
      const { engine } = game
      const { start_x, start_y } = game.tribe(seat)
      const x = (start_x + right) & 0xffff
      return engine.borrow(8, at => {
        for (const [i, part] of [
          x,
          start_y,
          engine.call('calc_point_height', x, start_y),
        ].entries())
          engine.data.setUint16(at + 2 * i, part, true)
        return game.view('object', engine.call('create_object', kind, model, seat, at))
      })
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

test('a box and an order in the next tick both go out', { skip }, async t => {
  const it = await table(t)
  const { game, match, order, orders, place, wait } = it
  // Until the opening camera has let the input go
  play(it, 120)
  const { start_x, start_y } = game.player
  const tick = (far: number, reads = () => {}) => {
    const [x, y] = [(start_x + far) & 0xffff, (start_y + far) & 0xffff]
    game.point({ screen: { x: 300 + (far >> 5), y: 200 + (far >> 5) }, ground: { x, y } })
    game.tick({
      controls() {
        reads()
        match.give()
      },
    })
    wait(25)
  }
  tick(-3000)
  tick(-3000, () => game.mouse(MOUSE.left, true))
  for (let far = -2000; far <= 3000; far += 1000) tick(far)
  tick(3000, () => game.mouse(MOUSE.left, false))
  tick(3000, () => order(SEND, WALK, place()))
  it.turn()
  assert.deepEqual(
    orders().map(packet => packet[12]),
    [BOX, SEND]
  )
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

test('a key that is held stays down while the match goes back', { skip }, async t => {
  const it = await table(t)
  const { game, goBack, match, other, server, turn } = it
  const { bytes, description } = game.engine
  const isDown = () =>
    ['keys_held', 'keys_down'].map(name => bytes[description.globals[name]![0] + UP] !== 0)
  // The opening camera locks the input
  play(it, 50)
  game.key(UP, true)
  turn()
  assert.deepEqual(isDown(), [true, true])
  // Another player gives an order that nobody foresaw
  server(
    match.turn - 2,
    other(match.turn - 1, 1, PAUSE, 0, 0),
    other(match.turn - 1, 1, PAUSE, 0, 0)
  )
  play(it, 2)
  assert.deepEqual(isDown(), [true, true])
  goBack()
  assert.deepEqual(isDown(), [true, true])
  game.key(UP, false)
  turn()
  goBack()
  assert.deepEqual(isDown(), [false, false])
})

test('a click that begins right after an order is not lost', { skip }, async t => {
  const it = await table(t)
  const { braves, game, match, order, orders, other, server, turn, wait } = it
  play(it, 120)
  const [first, second] = braves().toReversed() as [Records['object'], Records['object']]
  const tick = (reads: () => void) => {
    const { id, x, y } = second
    game.point({ screen: { x: 300, y: 200 }, ground: { x, y }, person: id })
    game.tick({ controls: () => (reads(), match.give()) })
    wait(25)
  }
  turn(() => order(PICK, 0, first.id))
  // He lets go, and presses on somebody else. Then comes something that nobody foresaw
  tick(() => [true, false].forEach(down => game.mouse(MOUSE.right, down)))
  assert.equal(orders().at(-1)![12], LET_GO)
  tick(() => game.mouse(MOUSE.left, true))
  const { shown } = match as unknown as { shown: object }
  server(match.turn - 2, ...[0, 1].map(() => other(match.turn - 1, 1, PAUSE, 0, 0)))
  turn()
  assert.notEqual(match['shown'], shown)
  tick(() => game.mouse(MOUSE.left, false))
  assert.equal(game.player.selected_count, 1)
  assert.deepEqual([orders().at(-1)![12], orders().at(-1)![8]], [PICK, second.id & 255])
})

test('a click on an enemy is still an attack after the match has gone back', { skip }, async t => {
  const it = await table(t)
  const { braves, game, goBack, match, orders, wait } = it
  play(it, 120)
  const click = ({ id, x, y }: Records['object']) => {
    for (const down of [undefined, true, false]) {
      game.point({ screen: { x: 300, y: 200 }, ground: { x, y }, person: id })
      game.tick({
        controls() {
          if (down !== undefined) game.mouse(MOUSE.left, down)
          match.give()
        },
      })
      wait(25)
    }
  }
  click(braves()[0]!)
  goBack()
  const foe = braves(1)[0]!
  click(foe)
  const [picked, sent] = orders()
  assert.deepEqual([picked![12], sent![12], sent![4]], [PICK, SEND, ATTACK])
})

/** What the player clicks. */
type Place = Pick<Pointed, 'ground' | 'person' | 'thing'>
const onPerson = ({ id, x, y }: Records['object']) => ({ person: id, ground: { x, y } })
const onThing = ({ id, x, y }: Records['object']) => ({ thing: id, ground: { x, y } })
/**
 * He chooses people and clicks on things. Which orders does each row give? A busy enemy does something unforeseen
 * in every turn, so the match goes back all the time.
 */
async function clicks(t: TestContext, busy: boolean) {
  const it = await table(t)
  const { braves, create, game, match, orders, other, server, turn } = it
  const { engine, player } = game
  const scenery = (model: number) => {
    const all: Records['object'][] = []
    game.each(one => void (one.model === model && all.push(one)), SCENERY)
    return all[0]!
  }
  const things: Record<'hut' | 'hisHut' | 'boat' | 'balloon', Records['object']>[] = []
  const mod = game.mod('things')
  t.after(() => mod.remove())
  mod.hook('step_countdown', {
    before() {
      if (game.state.order_turn !== 100) return
      things[0] = {
        hut: create(BUILDING, 1, 0, 3000),
        hisHut: create(BUILDING, 1, 1, 3000),
        boat: create(VEHICLE, BOAT, 0, 1000),
        balloon: create(VEHICLE, BALLOON, 0, 1500),
      }
      // Only the Shaman may use it
      const trigger = engine.call('vault_trigger', scenery(STONE_HEAD).address)
      engine.bytes.set([3], trigger + 0x68)
      engine.bytes.set([1], trigger + 0x6d)
    },
  })
  play(it, 125)
  let [back, told] = [0, 0]
  const replace = match['replace'].bind(match)
  match['replace'] = () => (back++, replace())
  const click = (place: Place) => {
    // The pointer rests there before and after, while turns go by
    for (const down of [undefined, undefined, true, false, undefined, undefined]) {
      game.point({ screen: { x: 300, y: 200 }, ...place })
      turn(() => {
        if (down !== undefined) game.mouse(MOUSE.left, down)
        match.give()
      })
      const own = orders().slice(told)
      told += own.length
      server(
        match.turn - 1,
        ...own.map(packet => record(new DataView(packet.buffer).getUint32(0, true), 0, packet)),
        ...(busy ? [other(match.turn - 1, 1, LET_GO, 0, 0)] : [])
      )
    }
  }
  const { hut, hisHut, boat, balloon } = things[0]!
  const { start_x: x, start_y: y } = player
  const shaman = onPerson(game.view('object', player.shaman))
  const head = onThing(scenery(STONE_HEAD))
  const [brave, sailor, pilot] = braves().map(onPerson) as [Place, Place, Place]
  const water = { ground: { x: 0, y: 0 } }
  const rows: Record<string, Place[]> = {
    ground: [brave, { ground: { x: x + 1500, y } }],
    water: [brave, water],
    'enemy man': [brave, onPerson(braves(1)[0]!)],
    'enemy hut': [brave, onThing(hisHut)],
    'own hut': [brave, onThing(hut)],
    tree: [brave, onThing(scenery(TREE))],
    'boat, water': [sailor, onThing(boat), water],
    'balloon, water': [pilot, onThing(balloon), water],
    'stone head': [brave, head],
    'stone head, Shaman': [shaman, head],
  }
  const given = Object.entries(rows).map(([name, places]) => {
    const before = orders().length
    places.forEach(click)
    return [name, orders().slice(before)] as const
  })
  return { given, back }
}

test('a click gives the same order however busy the enemy is', { skip }, async t => {
  const runs: Awaited<ReturnType<typeof clicks>>[] = []
  await t.test('quiet', async one => void runs.push(await clicks(one, false)))
  await t.test('busy', async one => void runs.push(await clicks(one, true)))
  assert.equal(runs[0]!.back, 0)
  assert.ok(runs[1]!.back > 50)
  // The first order of each row chooses somebody
  const kinds = runs[0]!.given.map(([name, all]) => [name, ...all.slice(1).map(one => one[4])])
  assert.deepEqual(kinds, [
    ['ground', WALK],
    ['water'],
    ['enemy man', ATTACK],
    ['enemy hut', RAID],
    ['own hut', ENTER],
    ['tree', CHOP],
    ['boat, water', BOARD, WALK],
    ['balloon, water', BOARD, WALK],
    ['stone head'],
    ['stone head, Shaman', PRAY],
  ])
  // All of an order but its turn
  const [quiet, busy] = runs.map(({ given }) =>
    given.map(([name, all]) => [name, ...all.map(one => one.slice(4).join(' '))])
  )
  assert.deepEqual(busy, quiet)
})

test('to go back to the same turns changes nothing in memory', { skip }, async t => {
  const it = await table(t)
  const { braves, create, game, goBack, order, turn } = it
  const { engine, globals, player, state } = game
  const mod = game.mod('ride')
  t.after(() => mod.remove())
  mod.hook('step_countdown', {
    before() {
      if (state.order_turn !== 140) return
      game.view('person', player.shaman).vehicle = create(VEHICLE, BALLOON, 0, 0).id
      // As an earthquake does. Only a picture ends it
      globals.load_level_flags |= SHAKES
    },
  })
  play(it, 145)
  // All that he can have in his hand or keep. A new kind of that needs a line here
  player.camera_angle = 300
  engine.call('save_camera_place', 1)
  const shaman = game.view('object', player.shaman)
  const { x, y } = shaman
  for (let i = 0; i < 3; i++) {
    game.point({ screen: { x: 300, y: 200 }, ground: { x, y } })
    turn(() => i || order(PICK, 0, shaman.id))
  }
  assert.equal(player.selected_count, 1)
  // A right click on the braves in the panel, and the camera follows one who stands
  engine.call('focus_next_person', BRAVE, 0, 0)
  state.portrait_person = braves()[0]!.id
  // As its key does, in the view that can turn
  engine.call('change_display_setting', 12, 0, 1)
  engine.call('set_follow_camera_mode', 3, 0, 0)
  engine.call('start_portrait_follow', 0)
  engine.call('step_follow_camera')
  const before = engine.bytes.slice(DATA, HEAP)
  goBack()
  const names = Object.entries(engine.description.globals).toSorted(([, a], [, b]) => a[0] - b[0])
  const lost: string[] = []
  engine.bytes.subarray(DATA, HEAP).forEach((now, i) => {
    const at = DATA + i
    // A picture writes into the objects that it shows
    if (now === before[i] || (at >= OBJECTS && at < OBJECTS + 2000 * OBJECT)) return
    const [name, [from]] = names.findLast(([, [address]]) => address <= at)!
    // Written anew before it is read
    if (name === 'creation_args') return
    lost.push(`${name} + 0x${(at - from).toString(16)}: ${before[i]} is ${now}`)
  })
  assert.deepEqual(lost, [])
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
  globals.level_flags_2 ^= SKY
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
      options: globals.level_flags_2,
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

test('an Armageddon locks the input as long as it is on, whoever foresaw it', { skip }, async t => {
  const it = await table(t)
  const { create, game, match, server, turn } = it
  const { globals, state } = game
  const mod = game.mod('armageddon')
  t.after(() => mod.remove())
  mod.hook('step_countdown', {
    before: () => {
      const isGuess = match['plays'] !== 'certain'
      if (isGuess && state.order_turn === 20) create(SPELL, ARMAGEDDON, 0, 0)
      if (state.order_turn === 80) create(SPELL, ARMAGEDDON, 0, 0)
      if (state.order_turn !== 140) return
      const all: number[] = []
      game.each(({ tribe, address }) => void (tribe === 0 && all.push(address)), PERSON)
      for (const person of all) game.engine.call('damage_person', person, -1, 30000, 1)
    },
  })
  /** An Armageddon is on, the input is locked for it, the panel is hidden. */
  const look = () => [
    (state.game_flags & 2) !== 0,
    (globals.input_lock_owners & 0x20) !== 0,
    (globals.session_flags & NO_PANEL) !== 0,
  ]
  play(it, 16)
  // The cast is lost with the line
  for (let i = 0; i < 18; i++) turn()
  assert.deepEqual(look(), [true, true, true])
  play(it, 1)
  turn()
  assert.deepEqual(look(), [false, false, false])
  assert.equal(globals.level_flags_1 & LOCKED, 0)
  // Another one begins while the page is hidden
  play(it, 20)
  server(120)
  match.work(1000)
  turn()
  assert.ok(match.turn >= 120)
  assert.deepEqual(look(), [true, true, true])
  // Shift+Escape is the key for no selection too. It must not free the player
  globals.modifier_keys = 1
  for (const down of [1, 0]) game.engine.call('handle_key', 1, down)
  globals.modifier_keys = 0
  turn()
  assert.deepEqual(look(), [true, true, true])
  // Who has lost may look around
  play(it, 60)
  assert.equal(match.result, 'lost')
  assert.deepEqual(look().slice(0, 2), [true, false])
})

test('only an order stops the game, and one lets it go on', { skip }, async t => {
  const it = await table(t)
  const { game, goBack, match, order, orders, other, server, turn } = it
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
  // The line has the name of who has stopped it
  server(match.turn - 1, other(match.turn + 1, 1, PAUSE, 0, 0))
  play(it, 2)
  assert.deepEqual(isPaused(), [true, true])
  assert.equal(game.view('status_line', game.globals.pause_line).tribe, 1)
  // The own one still counts when a better guess comes in the same turn
  game.tick({ controls: () => order(PAUSE, 0, 0) })
  match['shown'].wrong = true
  turn()
  assert.ok(!match['shown'].wrong)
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

test('and also when the order for it counts later than he saw it', { skip }, async t => {
  const it = await table(t)
  const { game, match, order, orders, posts, server, turn } = it
  play(it, 40)
  const { start_x, start_y } = game.player
  for (let i = 0; !posts().length; i++)
    turn(() => order(PLACE_POST, 0, (((start_x >> 8) + 2 * i) & 0xfe) | (start_y & 0xfe00)))
  turn(() => {
    game.globals.hovered_model = posts()[0]!.id
    game.action(REMOVES_POST)
  })
  assert.equal(posts().length, 0)
  server(match.turn, record(match.turn + 2, 0, orders().at(-1)!))
  play(it, 8)
  assert.equal(posts().length, 0)
})

test('the last one who is left has won, as soon as it is certain', { skip }, async t => {
  const it = await table(t)
  const { game, match, other, server, told, turn } = it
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
  const end = match.turn
  // His Shaman does not come back
  play(it, 600)
  assert.deepEqual([game.tribe(1).people_count, game.tribe(1).shaman], [0, 0])
  // The clock of the statistics has stopped
  const took = game.state.level_clock / 84
  assert.ok(took > gone && took <= end, `${took} turns`)
})

test('played again from the start it is the same game', { skip }, async t => {
  const it = await table(t)
  const { game, match, order, orders, other, place, plans, server, turn } = it
  play(it, 30)
  turn(() => order(BUILD, 1, place()))
  server(match.turn - 1, record(match.turn, 0, orders()[0]!))
  play(it, 90)
  server(match.turn)
  match.work(1000)
  const copies = match['copies']
  const certain = () => {
    copies.shown.take()
    copies.certain.put()
    const sum = sumOf(game.engine)
    copies.shown.put()
    return sum
  }
  const right = certain()
  // Something is wrong in memory
  copies.certain.image[0]!.content[0]! ^= 1
  match.again()
  match.work(0)
  assert.notEqual(certain(), right)
  match.work(1000)
  assert.equal(certain(), right)
  // Meanwhile what the others do shows as always. The server may say it once more
  match.again()
  match.slice = 0
  const seen = match.turn
  server(match.closed, other(seen + 1, 1, BUILD, 1, place(1)))
  for (let i = 0; i < 40; i++) match.work(0)
  match.again()
  play(it, 4)
  assert.equal(plans(1), 1)
  assert.ok(match['replayed']! > 40)
  assert.ok(match.certainTurn > seen)
  match.work(0)
  const same = certain()
  match.work(1000)
  assert.equal(match['replayed'], undefined)
  assert.equal(certain(), same)
})

test('a defeat that only the game from the start has is told', { skip }, async t => {
  const it = await table(t)
  const { game, match, told } = it
  const mod = game.mod('kills')
  mod.hook('step_countdown', {
    before: () => {
      if (match['plays'] !== 'again' || game.state.order_turn !== 40) return
      const all: number[] = []
      game.each(({ tribe, address }) => void (tribe === 0 && all.push(address)), PERSON)
      for (const person of all) game.engine.call('damage_person', person, -1, 30000, 1)
    },
  })
  t.after(() => mod.remove())
  play(it, 100)
  assert.deepEqual(told, [])
  match.again()
  play(it, 5)
  assert.equal(match['replayed'], undefined)
  assert.deepEqual([told, match.result], [['lost', 'out 0'], 'lost'])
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
    match.work(1000)
    assert.equal(match['replayed'], undefined)
    play(it, 5)
    assert.deepEqual([told, sounds], [['died 1'], 1])
    assert.equal(game.globals.screen_width, 1920)
  }
)

test(
  'a better guess gets more time after some in vain, but not without a limit',
  { skip },
  async t => {
    const { match, turn } = await table(t)
    for (let i = 0; i < 25; i++) turn()
    // Each look at the clock is a millisecond later
    let now = 0
    t.mock.method(performance, 'now', () => now++)
    for (const [vain, turns] of [
      [0, 2],
      [2, 8],
      [9, 11],
      [30, 20],
    ] as const) {
      match['shown'].wrong = true
      match['redone'] = undefined
      match['vain'] = vain
      match.work(3)
      assert.equal(match['redone']!['turn'], turns)
    }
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
  game.globals.preview_menu_entry = 0
  game.engine.call('set_pointer_tool', BUILDING_IN_HAND, game.player.address)
  const { x, y } = game.view('person', game.player.shaman)
  game.point({ screen: { x: 300, y: 200 }, ground: { x, y } })
  play(it, 5)
  assert.ok(game.globals.session_flags & NO_PLACE)
  match.end()
  assert.equal(game.globals.session_flags & NO_PLACE, 0)
  await files.load('mission 5')
  game.start(5, 'single')
  assert.equal(game.globals.session_flags & NETWORK, 0)
  assert.equal(game.globals.session_flags_2 & IMPROVED, 0)
})

const cellOf = ({ x, y }: { x: number; y: number }) => ((x >> 8) & 0xfe) | (y & 0xfe00)
const spellOf = (number: number, at = 0) => ((number << 27) | (at << 16)) >>> 0

test('an order is only for what the player has', { skip }, async t => {
  const it = await table(t)
  const { create, game, other, place, server } = it
  server(0, other(2, 0, BUILD, 1, place()))
  play(it, 5)
  const [hut, boat] = [create(BUILDING, 1, 0, 3000), create(VEHICLE, 1, 0, 1500)]
  let plan = 0
  game.each(one => void (plan = cellOf(one)), PLAN)
  const shaman = game.view('person', game.tribe(0).shaman)
  const point = (right: number) => (((shaman.x + right) & 0xffff) | (shaman.y << 16)) >>> 0
  const may = (seat: number, ...order: [number, number, number]) =>
    mayGive(game, seat, other(0, seat, ...order).subarray(5))
  const { id } = create(PERSON, BRAVE, 0, 0)
  // A Spy who looks like the other tribe
  const [spy, spyBoat] = [create(PERSON, SPY, 0, 1500), create(VEHICLE, 1, 0, 1500)]
  game.view('person', spy.address).disguise = 1 << 6
  game.engine.call('board_vehicle', spy.address, spyBoat.address)
  assert.equal(spyBoat.tribe, 1)
  for (const order of [
    [0x11, 0, plan],
    [0x2b, hut.id, 0],
    [0x40, 1, hut.id],
    [0x60, boat.id, 0],
    [0x61, 1, hut.id],
    [0x67, 1, boat.id],
    [0x60, spyBoat.id, 0],
    [0x61, 1, spyBoat.id],
    [PICK, 0, id],
    [PICK_MORE, 1, id],
    [0x4e, 1, id],
    [CAST, spellOf(2), point(3500)],
    [CAST, spellOf(2, id), point(3500)],
  ] as [number, number, number][]) {
    assert.ok(may(0, ...order), `own ${order}`)
    assert.ok(!may(1, ...order), `of another ${order}`)
  }
  const own = game.view('tribe_profile', game.state.profiles)
  assert.ok(!may(0, BUILD, 13, 0), 'no boats on this map')
  // Some maps allow all numbers, but the panel does not have them all
  own.buildings = -1
  for (const order of [
    [BUILD, 1 | (3 << 8), 0],
    [BUILD, 13, 0],
    [SEND, 0x13 | (0xfff << 16), 0],
    [SEND, 0x1c | (id << 16), 0],
    [0x6e, 0x80 + 2, 0],
  ] as [number, number, number][])
    assert.ok(may(0, ...order), `${order}`)
  // An object from 1840 on is another one on each computer
  const smoke = 1900
  const far = create(PERSON, BRAVE, 1, 0)
  for (const order of [
    [0x11, 0, cellOf(hut)],
    [0x2b, 0x20000000, 0],
    [0x40, 1, id],
    [BUILD, 3, 0],
    [BUILD, 11, 0],
    [BUILD, 1 | (4 << 8), 0],
    [0x69, 11, 0],
    [SEND, 0x1c | (smoke << 16), 0],
    [SEND, 200, 0],
    [0x71, 1, smoke],
    [CAST, spellOf(2, smoke), point(0)],
    [CAST, spellOf(2), point(8000)],
    [CAST, spellOf(2, far.id), point(0)],
    [CAST, spellOf(31), point(0)],
    [0x6e, 58, 0],
  ] as [number, number, number][])
    assert.ok(!may(0, ...order), `${order}`)
})

test('an order of a changed page harms nobody, and does not end the match', { skip }, async t => {
  const it = await table(t)
  const { create, game, match, other, place, server } = it
  const mod = game.mod('hut')
  mod.hook('step_countdown', {
    before: () => void (game.state.order_turn === 3 && create(BUILDING, 1, 0, 3000)),
  })
  t.after(() => mod.remove())
  play(it, 5)
  const huts = () => {
    const all: Records['object'][] = []
    game.each(one => void all.push(one), BUILDING)
    return all
  }
  const turn = match.turn + 1
  server(
    match.closed,
    other(turn, 1, 0x2b, 0x20000000, 0),
    other(turn, 1, BUILD, 11, place(1)),
    other(turn, 1, 0x11, 0, cellOf(huts()[0]!))
  )
  play(it, 10)
  assert.ok(match.certainTurn > turn)
  assert.equal(huts().length, 1)
  // Another one at which the engine stops
  const [complained, { complain }] = [[] as string[], game]
  Object.assign(game, { complain: (_: unknown, what: string) => complained.push(what) })
  t.after(() => Object.assign(game, { complain }))
  game.engine.occupy('process_tribe_cmd', () => {
    throw new Error('stops')
  })
  server(match.closed, other(match.turn + 1, 1, SEND, WALK, 0))
  play(it, 10)
  game.engine.vacate('process_tribe_cmd')
  assert.ok(match.certainTurn > turn + 8)
  assert.equal(complained[0], 'order 87')
})

test('nobody can end the level for all', { skip }, async t => {
  const it = await table(t)
  play(it, 5)
  it.turn(() => it.order(END, 3, 0))
  assert.equal(it.orders().length, 0)
  assert.equal(it.game.waitingOrder.command, 0)
})
