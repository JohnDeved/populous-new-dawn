// Thousands of people: more than the original has room for. Needs the built engine and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCrowd, crowd, Hand } from '../app/developer/crowd.ts'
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
/** Of 800 orders so many are left when people have given themselves as many as they may. */
const LEFT = 100

const newGame = async (saved = new Map<string, Uint8Array>()) => {
  await files.load('core', `mission ${MISSION}`)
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
const fill = (game: Game, many: number) => {
  const { player } = game
  return crowd(new Hand(game), many, player.camera_x / CELL, player.camera_y / CELL)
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
  assert.ok(state.order_count > 600 && state.order_count <= 800 - LEFT)
  // Both tribes have about half of them, and some have fallen
  assert.ok(player.people_count > MANY / 4)

  // An order counts one turn later
  game.order(SELECT, 0, 0)
  play(game, 2)
  const chosen = player.selected_count
  assert.ok(chosen > MANY / 4, `${chosen} chosen`)
  const { x, y } = game.view('object', player.shaman)
  game.order(ORDER, GO, (((y >> 9) << 9) | ((x >> 9) << 1)) & 0xffff)
  play(game, 2)
  let most = 0
  for (let i = 1; i < 800; i++)
    most = Math.max(most, game.view('order', state.orders + i * game.sizeOf('order')).references)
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
  play(game, 5)
  const now = people(game)
  assert.equal(enter(), now)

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
