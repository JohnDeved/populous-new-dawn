// Thousands of people: more than the original has room for. Needs the built engine and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCrowd, crowd, Hand, WIDEST } from '../app/developer/crowd.ts'
import { checksum } from '../app/developer/recording.ts'
import { comesSoon } from '../bridge/ahead.ts'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Copy } from '../bridge/copy.ts'
import { FIRST_DEMO } from '../bridge/demo.ts'
import { HEAP } from '../bridge/engine.ts'
import { Game, MOST_OBJECTS } from '../bridge/game.ts'
import { startMap } from '../bridge/match-start.ts'
import { canSave, filesOf, recordPath, resume, saveApart, statePath } from '../bridge/save.ts'
import { BOX_OPEN, MENUS } from '../bridge/situation.ts'
import { createPlayer } from './original/player.ts'
import { packedFiles } from './packs.ts'

const skip = !isBuilt() || !isPacked()
const files = packedFiles()
/** Commands of the engine: select all, send the selected. The order to go somewhere. */
const [SELECT, ORDER, GO] = [0x48, 0x57, 3]
const [MISSION, MANY, PERSON, CELL] = [5, 5000, 1, 512]
/** The orders of the original, and behind them those that people of a crowd give themselves. */
const [ORDERS, FIRST_MORE, MORE] = [800, 24_504, 6553]
/** In the first turns so many of the 800 others than the player have at the most, such as the computer. */
const LEFT = 100
/** Bytes from an object to its place. */
const PLACE = 0x3d
/** `state` of who rests in his place. */
const AT_REST = 19
/** `state` of who fights. */
const FIGHTS = 25
/** `class` and `model` of who has fallen. */
const [HELPER, BODY] = [10, 12]
/** His `substate`: he lies there, then his soul rises, and then he is not seen any more. */
const [LIES, GONE] = [1, 4]
/** And of who meets an enemy, and who follows an order. */
const [MEETS, FOLLOWS] = [29, 10]

const newGame = async (saved = new Map<string, Uint8Array>(), mission = MISSION) => {
  await files.load('core', `mission ${mission}`)
  const game = new Game(readProgram(), {
    readFile: path => saved.get(path) ?? files.read(path),
    writeFile: (path, content) =>
      void (content ? saved.set(path, content.slice()) : saved.delete(path)),
    complain: error => {
      throw error
    },
  })
  game.boot()
  return game
}
/** Units on one axis, the shorter way round the world. */
const far = (way: number) => Math.abs((way << 16) >> 16)
const fill = (game: Game, many: number) => {
  const { player } = game
  return crowd(new Hand(game), many, player.camera_x / CELL, player.camera_y / CELL)
}
const order = (game: Game, number: number) =>
  game.view('order', game.state.orders + number * game.sizeOf('order'))
/** So many of these orders somebody has. */
const ordersOf = (game: Game, first: number, many: number) => {
  let used = 0
  for (let i = 0; i < many; i++) used += Number(order(game, first + i).references !== 0)
  return used
}
const people = (game: Game) => {
  let count = 0
  game.each(() => void count++, PERSON)
  return count
}
/** With 200 people the original has something to say, and waits. */
const answer = (game: Game) => () => {
  if (game.globals.message_box_state === BOX_OPEN) game.pressBoxButton(0)
}
const play = (game: Game, turns: number, controls = answer(game)) => {
  for (let i = 0; i < turns; i++) game.tick({ turn: true, controls })
}

test('a crowd has room, and the player can still send people', { skip }, async () => {
  const game = await newGame()
  game.crowd = true
  game.start(MISSION, 'single')
  const before = people(game)
  assert.equal(fill(game, MANY), MANY)
  assert.equal(people(game), before + MANY)
  assert.equal(canSave(game), false)

  play(game, 40)
  const { state, player } = game
  assert.ok(state.order_count > ORDERS, `${state.order_count} orders`)
  assert.ok(ordersOf(game, 0, ORDERS) < LEFT, 'the player has his 800 for himself')
  // Both tribes have about half of them, and some have fallen
  assert.ok(player.people_count > MANY / 4)

  // An order counts one turn later
  game.order(SELECT, 0, 0)
  // A message box can hold the game for a while
  for (let i = 0; i < 20 && !player.selected_count; i++) play(game, 1)
  const chosen = player.selected_count
  assert.ok(chosen > MANY / 4, `${chosen} chosen`)
  const { x, y } = game.view('object', player.shaman)
  game.order(ORDER, GO, (((y >> 9) << 9) | ((x >> 9) << 1)) & 0xffff)
  play(game, 2)
  let most = 0
  for (let i = 1; i < ORDERS; i++) most = Math.max(most, order(game, i).references)
  assert.ok(most > chosen / 2, `one order for ${most} of ${chosen}`)
})

test('a full crowd makes nobody more, and goes on', { skip }, async () => {
  const game = await newGame()
  game.crowd = true
  game.start(MISSION, 'single')
  const made = fill(game, Infinity)
  assert.ok(made > 6000 && made < game.objects, `${made} made`)
  play(game, 100, createPlayer(game, 1))
  assert.ok(people(game) > 3000)
})

test('nothing of a crowd is left in the next mission', { skip }, async () => {
  const sums = []
  for (const first of [true, false]) {
    const game = await newGame()
    // The engine takes some of its own memory over into the next mission, after every battle
    const before = new Copy(game)
    before.take()
    game.crowd = first
    game.start(MISSION, 'single')
    if (first) fill(game, MANY)
    play(game, 20)
    before.put()
    game.milliseconds = 0
    game.crowd = false
    game.start(MISSION, 'single')
    play(game, 100)
    assert.ok(people(game) < 200)
    assert.equal(canSave(game), true)
    sums.push(checksum(game))
  }
  assert.equal(sums[0], sums[1])
})

test('the table, the objects of a crowd and the heap lie behind each other', { skip }, async () => {
  const game = await newGame()
  game.crowd = true
  game.start(MISSION, 'single')
  const { object_by_id: table } = game.globals
  const [first, last] = [game.object(2000)!.address, game.object(MOST_OBJECTS - 1)!.address]
  assert.ok(table + 4 * MOST_OBJECTS <= first)
  assert.equal(last, first + (MOST_OBJECTS - 2001) * game.sizeOf('object'))
  assert.ok(last + game.sizeOf('object') <= HEAP)
})

test('only missions that begin get a crowd: no match, demo or loaded game', { skip }, async () => {
  const saved = new Map<string, Uint8Array>()
  const game = await newGame(saved)
  const part = createCrowd(game, MANY)
  const enter = () => {
    part.mission!()
    part.turn!()
    return people(game)
  }
  game.crowd = false
  game.start(MISSION, 'single')
  const usual = people(game)
  play(game, 20)
  const save = saveApart(game, saved)
  const { state, record } = filesOf(save)
  saved.set(recordPath(1), record).set(statePath(1, record), state)

  game.crowd = true
  game.start(MISSION, 'single')
  assert.equal(enter(), usual + MANY)
  // Also if he comes back to it from the menu, it goes on and does not begin anew
  play(game, 5)
  const now = people(game)
  assert.ok(Math.abs(enter() - now) <= MANY / 100, `${people(game)} after ${now}`)

  resume(game, 1, save)
  assert.equal(game.objects, 2000)
  assert.ok(enter() < 500, `${people(game)} people`)
  assert.equal(canSave(game), true)
  game.start(MISSION, 'single')
  assert.equal(enter(), usual + MANY)

  const map = 133
  await files.load('maps', `mission ${map}`)
  startMap(game, { map, seat: 0 })
  assert.equal(game.objects, 2000)
  assert.ok(enter() < 500, `${people(game)} people`)

  await files.load(`demo ${FIRST_DEMO}`)
  game.demo()
  assert.equal(game.objects, 2000)
  assert.ok(enter() < 500, `${people(game)} people`)
})

test(
  'only in a crowd idle people do not all look for work in the same turn',
  { skip },
  async () => {
    const [BRAVE, RESTS, AGAIN] = [2, 17, 128]
    for (const isCrowd of [false, true]) {
      const game = await newGame()
      game.crowd = isCrowd
      game.start(MISSION, 'single')
      fill(game, 300)
      /** Who of them looks for work after so many idle turns. */
      const looking = (turns: number) => {
        const found: number[] = []
        game.each(({ address, id, model }) => {
          if (model !== BRAVE) return
          const person = game.view('person', address)
          if (person.tribe !== game.globals.player_tribe) return
          person.state = RESTS
          person.idle_turns = turns
          game.engine.call('find_idle_work', address)
          if (person.idle_turns === AGAIN) found.push(id)
        }, PERSON)
        return found
      }
      const all = looking(1000)
      assert.ok(all.length > 20, `${all.length} Braves`)
      assert.deepEqual(looking(255), [])
      const first = isCrowd ? all.filter(id => id % 64 === 0) : all
      assert.deepEqual(looking(256), first)
      assert.deepEqual(looking(319), all)
    }
  }
)

test('a turn in parts is the same turn', { skip }, async () => {
  const sums = []
  for (const parts of [1, 4]) {
    const game = await newGame()
    game.crowd = true
    game.start(MISSION, 'single')
    play(game, 60)
    fill(game, 1500)
    let pictures = 0
    for (let i = 0; i < 100; i++) {
      // Only the turn itself: what else a tick does would come between its parts
      const { engine, globals, state } = game
      const before = state.turn
      const many = Math.ceil(globals.object_count / parts)
      let next = parts === 1 ? engine.call('main_loop_inner') && 0 : engine.call('begin_turn', many)
      for (; next; pictures++) next = engine.call('go_on_with_turn', next, many)
      assert.equal(state.turn, before + 1)
    }
    if (parts > 1) assert.ok(pictures >= 290, `${pictures} more parts`)
    // The picture of his step is another one in a later part. Only animations go by it
    for (let id = 1; id < MOST_OBJECTS; id++) game.object(id)!.visit_stamp = 0
    sums.push(checksum(game))
  }
  assert.equal(sums[0], sums[1])
})

test(
  'a crowd plays its turns in parts, and is done when somebody needs the whole turn',
  { skip },
  async () => {
    const game = await newGame()
    game.crowd = true
    game.start(MISSION, 'single')
    play(game, 60)
    fill(game, 1500)
    const { state } = game
    /** Counters of people go up by one with each step. */
    const steps = () => {
      let sum = 0
      game.each(({ counter }) => void (sum += counter))
      return sum
    }
    const went = (act: () => void) => {
      const before = steps()
      act()
      return steps() !== before
    }
    game.turnParts = 3
    const { turn } = state
    game.tick({ turn: true })
    assert.equal(state.turn, turn + 1)
    assert.ok(went(() => game.goOn()))
    assert.ok(went(() => game.finishTurn()))
    assert.ok(!went(() => game.goOn()) && !went(() => game.finishTurn()))
    // The next tick does not wait for the last turn either
    game.tick({ turn: true })
    assert.ok(went(() => game.tick()))
    assert.ok(!went(() => game.goOn()))
    // Who asks whether something comes soon asks about whole turns
    game.tick({ turn: true })
    comesSoon(game, 1, () => false)
    assert.ok(!went(() => game.goOn()))
    // On another screen it does not go on
    game.tick({ turn: true })
    const { interface_state } = game.globals
    game.globals.interface_state = MENUS
    assert.ok(!went(() => game.goOn()) && !went(() => game.finishTurn()))
    game.globals.interface_state = interface_state
    assert.ok(!went(() => game.goOn()))
    // Nor is anything left for another mission, or the same one from its start
    for (const begin of [() => game.restart(), () => game.start(MISSION, 'single')]) {
      game.tick({ turn: true })
      begin()
      assert.ok(!went(() => game.goOn()))
    }
    // A mod that has the turn for itself gets all of it
    let whole = 0
    game.hooks.add('main_loop_inner', { before: () => void whole++ })
    game.tick({ turn: true })
    assert.ok(!went(() => game.goOn()))
    assert.equal(whole, 1)
  }
)

test(
  'thousands fight, and not only as many as there are orders in the original',
  { skip },
  async () => {
    const game = await newGame()
    game.crowd = true
    game.start(MISSION, 'single')
    assert.equal(ordersOf(game, FIRST_MORE, MORE), 0, 'the table of the land is gone')
    play(game, 60)
    fill(game, 4000)
    play(game, 50)
    let [fights, attacks] = [0, 0]
    game.each(({ state, address }) => {
      fights += Number(state === FIGHTS)
      attacks += Number(game.view('person', address).immediate_order > FIRST_MORE)
    }, PERSON)
    assert.ok(fights > 1200, `${fights} fight`)
    const [usual, more] = [ordersOf(game, 0, ORDERS), ordersOf(game, FIRST_MORE + 1, MORE - 1)]
    assert.ok(more > ORDERS, `${more} more orders`)
    assert.equal(usual + more, game.state.order_count)
    // Who sees enemies from the same cell has the same order
    assert.ok(attacks > 1.5 * more, `${more} orders for ${attacks}`)
  }
)

test(
  'of 14,000 on the widest field nearly all fight, and the camera sees it',
  { skip },
  async () => {
    const game = await newGame(undefined, WIDEST)
    const part = createCrowd(game, 14_000)
    game.start(WIDEST, 'single')
    part.mission!()
    // People who meet somebody are about to fight, and Firewarriors shoot while they follow their order
    const busy = new Set([FIGHTS, MEETS, FOLLOWS])
    const { player } = game
    let [x, y] = [0, 0]
    for (let i = 0; i < 30; i++) {
      part.turn!()
      // Without the page the engine moves the camera on later
      if (i === 2) [x, y] = [player.camera_x, player.camera_y]
      play(game, 1)
    }
    const states = new Map<number, number>()
    let near = 0
    game.each(({ state, x: atX, y: atY }) => {
      states.set(state, (states.get(state) ?? 0) + 1)
      near += Number(Math.max(far(atX - x), far(atY - y)) < 12 * CELL)
    }, PERSON)
    const all = people(game)
    const inFights = states.get(FIGHTS)! + states.get(MEETS)!
    const withThem = [...states].reduce(
      (sum, [state, many]) => sum + (busy.has(state) ? many : 0),
      0
    )
    assert.ok(all > 12_000, `${all} people`)
    assert.ok(inFights > 0.65 * all, `${inFights} of ${all} fight`)
    assert.ok(withThem > 0.9 * all, `${withThem} of ${all} fight or go there`)
    assert.ok(near > 2000, `${near} around the camera`)
  }
)

test(
  'the battle goes on: others come for those who fall, also after a minute',
  { skip },
  async () => {
    const game = await newGame(undefined, WIDEST)
    const part = createCrowd(game, 4000)
    game.start(WIDEST, 'single')
    part.mission!()
    // Two who come into the same cell do not stand in each other, and nobody vanishes before he has lain there
    const places = new Set<number>()
    const lay = new Set<number>()
    let vanished = 0
    for (let i = 0; i < 800; i++) {
      const before = new Set<number>()
      if (i === 400) game.each(({ id }) => void before.add(id), PERSON)
      part.turn!()
      if (i === 400)
        game.each(({ id, x, y }) => {
          if (!before.has(id)) places.add((x % CELL) * CELL + (y % CELL))
        }, PERSON)
      // After 20 turns nobody is left who was not seen from his beginning
      if (i >= 400 && i < 430)
        game.each(({ id, model, substate }) => {
          if (model !== BODY) return
          if (substate >= LIES && substate < GONE) lay.add(id)
          else if (substate === GONE && i > 420 && !lay.has(id)) vanished++
        }, HELPER)
      play(game, 1)
    }
    assert.ok(places.size > 3, `${places.size} places in a cell`)
    assert.equal(vanished, 0)
    let [all, fights, fallen] = [0, 0, 0]
    game.each(one => {
      if (one.class === PERSON) {
        all++
        fights += Number(one.state === FIGHTS || one.state === MEETS)
      } else if (one.class === HELPER && one.model === BODY) fallen++
    })
    assert.ok(all > 3600 && all < 4400, `${all} people`)
    assert.ok(fights > 0.5 * all, `${fights} of ${all} fight`)
    // The original would still keep more than all of them
    assert.ok(fallen < 2000, `${fallen} have fallen`)
    // Neither tribe wins
    const [own, other] = [0, 1].map(tribe => game.tribe(tribe).people_count) as [number, number]
    assert.ok(Math.abs(own - other) < 400, `${own} against ${other}`)
  }
)

test(
  'the walks through all orders find those of a crowd, and touch nothing between',
  { skip },
  async () => {
    const game = await newGame()
    game.crowd = true
    game.start(MISSION, 'single')
    play(game, 60)
    const { engine, state } = game
    const [attack, build, last] = [FIRST_MORE + 1, FIRST_MORE + 7, FIRST_MORE + MORE - 1]
    const give = (number: number, command: number, a: number) => {
      Object.assign(order(game, number), { command, flags: 0, a, references: 1 })
      state.order_count++
    }
    const between = () => {
      const size = game.sizeOf('order')
      return engine.bytes.slice(state.orders + ORDERS * size, state.orders + FIRST_MORE * size)
    }
    let house = 0
    game.each(({ id }) => void (house ||= id), 2)
    assert.ok(house)
    give(attack, 28, 0)
    give(build, 10, house)
    give(last, 28, house)
    const before = between()
    engine.call('cancel_invalid_orders')
    assert.deepEqual(
      [attack, build, last].map(number => order(game, number).flags & 1),
      [1, 0, 0]
    )
    engine.call('set_dismantling', game.object(house)!.address, 0)
    assert.equal(order(game, build).flags & 1, 1)
    // People who build there change over, also with the last of the orders
    const { x, y } = game.object(house)!
    const cell = ((y >> 8) << 8) | (x >> 8)
    Object.assign(order(game, last), { command: 6, flags: 0, a: 0, b: cell })
    engine.call('set_dismantling', game.object(house)!.address, 1)
    assert.deepEqual([order(game, last).command, order(game, last).a], [10, house])
    // Once in a turn a guard order moves its helper
    const made = engine.call('create_object', 10, 10, 0, game.object(house)!.address + PLACE)
    assert.ok(made)
    const guards = game.view('guard_helper', made)
    guards.last_turn = state.turn - 1
    Object.assign(order(game, attack), {
      command: 11,
      flags: 0,
      object: game.view('object', made).id,
    })
    engine.call('step_guard_orders')
    assert.equal(guards.last_turn, state.turn)
    const now = between()
    const changed = before.reduce((sum, byte, i) => sum + Number(byte !== now[i]), 0)
    assert.equal(changed, 0)
  }
)

/** `level_flags_1`: the objects take their step, and who asks for an order then asks for himself. */
const STEPS = 0x40
/** Whether the orders that people hold are those that the engine counts. */
const agree = (game: Game) => {
  const held = new Map<number, number>()
  game.each(({ address }) => {
    const { orders, immediate_order } = game.view('person', address)
    const row = Array.from({ length: 8 }, (_, i) =>
      game.engine.data.getUint16(orders + 2 * i, true)
    )
    for (const number of [...row, immediate_order])
      if (number) held.set(number, (held.get(number) ?? 0) + 1)
  }, PERSON)
  const all = [
    ...Array(ORDERS).keys(),
    ...Array.from({ length: MORE - 1 }, (_, i) => FIRST_MORE + 1 + i),
  ]
  const wrong = all.filter(i => order(game, i).references !== (held.get(i) ?? 0))
  const used = all.filter(i => order(game, i).references).length
  return !wrong.length && used === game.state.order_count
}

test(
  'when nearly all orders are in use nobody gets one, but the player still does',
  { skip },
  async () => {
    const game = await newGame()
    game.crowd = true
    game.start(MISSION, 'single')
    const { globals, state, engine } = game
    const ask = (itself: boolean) => {
      if (itself) globals.level_flags_1 |= STEPS
      else globals.level_flags_1 &= ~STEPS
      return engine.call('allocate_person_order')
    }
    assert.ok(ask(true) > FIRST_MORE)
    // All but 200 are in use. The search goes around the end, and finds each of the others
    for (let i = 1; i < MORE; i++) order(game, FIRST_MORE + i).references = Number(i > 200)
    state.order_count = MORE - 201
    const number = ask(true)
    assert.ok(number > FIRST_MORE && number <= FIRST_MORE + 200, `${number}`)
    state.order_count++
    assert.equal(ask(true), 0)
    // Nor does it search for ever if the count is wrong
    for (let i = 1; i < MORE; i++) order(game, FIRST_MORE + i).references = 1
    state.order_count = 0
    assert.equal(ask(true), 0)
    const own = ask(false)
    assert.ok(own > 0 && own < ORDERS)
  }
)

test('a crowd keeps its orders in the menu, and loses them with its level', { skip }, async () => {
  const game = await newGame()
  game.crowd = true
  game.start(MISSION, 'single')
  for (const begin of [() => game.restart(), () => game.start(MISSION, 'single')]) {
    fill(game, 2000)
    play(game, 60)
    assert.ok(ordersOf(game, FIRST_MORE + 1, MORE - 1) > 500)
    assert.ok(agree(game))
    // Back from the main menu into the mission that goes on
    game.open()
    assert.ok(agree(game))
    play(game, 10)
    assert.ok(agree(game))
    // As after an error of the engine in the middle of a step
    game.globals.level_flags_1 |= STEPS
    begin()
    assert.equal(ordersOf(game, FIRST_MORE, MORE), 0)
    assert.ok(agree(game))
  }
})

test('in a peaceful crowd most find a place to rest, and each has his own', { skip }, async () => {
  const game = await newGame()
  game.crowd = true
  game.start(MISSION, 'single')
  const { player, globals } = game
  const own = globals.player_tribe
  const [x, y] = [player.camera_x / CELL, player.camera_y / CELL]
  crowd(new Hand(game), 1500, x, y, [own, own])
  play(game, 300)
  const places = new Map<string, number>()
  let [all, rest] = [0, 0]
  game.each(({ tribe, state, address }) => {
    if (tribe !== own) return
    all++
    if (state !== AT_REST) return
    rest++
    const person = game.view('person', address)
    const place = `${person.resting_cell} ${person.resting_slot & 15}`
    places.set(place, (places.get(place) ?? 0) + 1)
  }, PERSON)
  // The others have given themselves an order, such as to preach
  assert.ok(all > 1400 && rest > 0.7 * all, `${rest} of ${all} rest`)
  assert.ok(places.size > 0.98 * rest, `${places.size} places for ${rest}`)
})

test('a mission with a crowd goes the same way again after another one', { skip }, async () => {
  const sums = []
  const game = await newGame()
  const before = new Copy(game)
  before.take()
  for (let round = 0; round < 2; round++) {
    // All but what the engine keeps for a crowd
    if (round) before.put()
    game.milliseconds = 0
    game.crowd = true
    game.start(MISSION, 'single')
    fill(game, 2000)
    play(game, 80)
    sums.push(checksum(game))
  }
  assert.equal(sums[0], sums[1])
})

test('whom the player sends gets a route, and not only so many in a turn', { skip }, async () => {
  const game = await newGame()
  game.crowd = true
  game.start(MISSION, 'single')
  const { player, globals } = game
  const own = globals.player_tribe
  const [x, y] = [player.camera_x / CELL, player.camera_y / CELL]
  crowd(new Hand(game), 600, x, y, [own, own])
  play(game, 30)
  const routes: number[] = []
  game.hooks.add('build_person_route', {
    before: ({ person }) => void (person.tribe === own && routes.push(game.state.turn)),
  })
  game.order(SELECT, 0, 0)
  for (let i = 0; i < 20 && !player.selected_count; i++) play(game, 1)
  const chosen = player.selected_count
  assert.ok(chosen > 400)
  game.order(ORDER, GO, (((Math.floor(y) + 12) & 127) << 9) | (((Math.floor(x) + 12) & 127) << 1))
  play(game, 4)
  const most = Math.max(...[...new Set(routes)].map(turn => routes.filter(t => t === turn).length))
  assert.ok(most > 100, `${most} in a turn`)
})

test(
  'of those who go after an enemy by themselves only some get a new route in a turn',
  { skip },
  async () => {
    const game = await newGame()
    game.crowd = true
    game.start(MISSION, 'single')
    play(game, 60)
    fill(game, 4000)
    play(game, 10)
    /** `attack_area_by_itself` */
    const GOES_AFTER = 21
    const routes = new Map<string, number>()
    game.hooks.add('build_person_route', {
      before({ person }) {
        const { immediate_order, orders, order_cursor } = game.view('person', person.address)
        const first = game.engine.data.getUint16(orders + 2 * order_cursor, true)
        if (order(game, immediate_order || first).command !== GOES_AFTER) return
        const turn = `${person.tribe} ${game.state.turn}`
        routes.set(turn, (routes.get(turn) ?? 0) + 1)
      },
    })
    play(game, 20)
    const most = Math.max(...routes.values())
    // It counts searches, and not each route needs one. Without the limit there are more than 300
    assert.ok(most > 20 && most < 150, `${most} in a turn`)
  }
)

test('everybody goes on with his steps, also in the last part of a turn', { skip }, async () => {
  const shares = []
  for (const parts of [1, 2, 4]) {
    const game = await newGame()
    game.crowd = true
    game.start(MISSION, 'single')
    play(game, 60)
    fill(game, 1500)
    play(game, 20)
    game.turnParts = parts
    const pictures = () => {
      const all = new Map<number, number>()
      game.each(({ id, address, sprite }) => {
        const at = game.view('object', address)
        all.set(id, sprite * 256 + at.frame)
      }, PERSON)
      return all
    }
    let changes = 0
    let last = pictures()
    // As on the page: a turn in each third tick or so, and a picture between two ticks
    for (let tick = 0; tick < 45; tick++) {
      game.tick({ turn: tick % 3 === 0, controls: answer(game) })
      game.goOn()
      const now = pictures()
      for (const [id, picture] of now) changes += Number(last.get(id) !== picture)
      last = now
    }
    shares.push(changes / last.size)
  }
  const [whole, two, four] = shares as [number, number, number]
  assert.ok(two > 0.95 * whole && four > 0.95 * whole, shares.join(' '))
})
