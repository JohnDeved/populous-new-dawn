// Needs `python engine/build.py wasm` and `node tools/pack.ts`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../bridge/built.ts'
import { showsDemo } from '../bridge/demo.ts'
import { Game } from '../bridge/game.ts'
import { canSave } from '../bridge/save.ts'
import { landOf, MAIN_MENU, MENUS, PLAYING, TITLE_PAGE } from '../bridge/situation.ts'
import { checksum } from './developer/recording.ts'
import { createFiles } from './files/files.ts'
import { createFlow, partsOf } from './flow.ts'
import type { Controls, Part } from './parts.ts'

const skip = !isBuilt() || !isPacked()
/** The menu that asks before the end of the program. */
const QUIT = 1
const [ENTER, DOWN, UP] = [0x1c, 0xd0, 0xc8]
const TICK = 25
/** A tick of the Rolling Demo, and a turn. */
const DEMO_TICK = 71

/** The page without a page: it hears which screens begin, and presses keys. */
function pretend() {
  const net = { works: true, late: false }
  /** The controls do not want to wait. */
  const click = { hurries: false }
  const files = createFiles(async name => {
    if (!net.works) throw new Error('no network')
    if (net.late) return new Promise<Response>(() => {})
    return new Response(readPack(name))
  })
  const game = new Game(readProgram(), { readFile: files.read })
  const { globals } = game
  const begun: number[] = []
  const errors: unknown[] = []
  let keys: number[] = []
  const part: Part = {
    mission: () => void begun.push(globals.interface_state),
    screen: () => void begun.push(globals.interface_state),
  }
  const camera = { before() {}, after(_left: number) {} }
  const controls = {
    aim: () => game.point({ screen: { x: 0, y: 0 } }),
    get hurries() {
      return click.hurries && keys.length > 0
    },
    deliver() {
      for (const down of [true, false]) for (const key of keys) game.key(key, down)
      keys = []
    },
  } as Controls
  const flow = createFlow({
    game,
    files,
    parts: [part],
    controls,
    camera,
    fail: error => void (error && errors.push(error)),
    rescue(error) {
      errors.push(error)
      return () => void flow.play(2)
    },
  })
  let time = 0
  /** A picture every 5 ms for so long. The keys go down before the first one. */
  function show(length: number, ...pressed: number[]) {
    keys = pressed
    for (const end = time + length; time < end;) flow.run((time += 5))
  }
  /** One tick for each key, 0 for none. */
  async function press(...all: number[]) {
    for (const key of all) {
      keys = key ? [key] : []
      flow.run((time += TICK))
      await settled()
    }
  }
  async function settled() {
    while (flow.loads) await new Promise(resolve => setImmediate(resolve))
  }
  /** Ticks of a demo until `done`. The number of them. */
  async function watch(done: () => boolean) {
    let ticks = 0
    for (; !done(); ticks++) {
      flow.run((time += DEMO_TICK))
      assert.ok(!flow.loads, 'the next demo is there in time')
      if (!flow.ready) await new Promise(resolve => setImmediate(resolve))
    }
    return ticks
  }
  return {
    files,
    game,
    globals,
    flow,
    part,
    camera,
    begun,
    errors,
    net,
    click,
    show,
    press,
    settled,
    watch,
  }
}

test('title page, main menu, tutorial and back, again and again', { skip }, async () => {
  const { game, globals, flow, begun, errors, press, settled } = pretend()
  flow.title()
  await settled()
  await press(0, 0)
  assert.deepEqual([globals.interface_state, globals.menu], [MENUS, TITLE_PAGE])
  await press(ENTER)
  let memory = 0
  for (let round = 0; round < 4; round++) {
    assert.equal(globals.menu, MAIN_MENU)
    // The menu remembers the row
    await press(round ? 0 : DOWN, ENTER, 0, 0, 0)
    assert.equal(globals.interface_state, PLAYING)
    assert.equal(globals.level_number, 79)
    game.engine.call('open_pause_menu')
    game.engine.call('quit_game')
    await press(0, 0, 0)
    assert.equal(globals.interface_state, MENUS)
    if (round === 1) memory = game.engine.memory.buffer.byteLength
  }
  assert.equal(game.engine.memory.buffer.byteLength, memory)
  assert.deepEqual(begun, [MENUS, ...Array.from({ length: 4 }, () => [PLAYING, MENUS]).flat()])
  assert.deepEqual(errors, [])
})

test(
  'the files of a mission stay until all parts have taken over the next one',
  { skip },
  async () => {
    const { files, game, flow, part, errors } = pretend()
    const path = () => `data/bigf0-${landOf(game)}.dat`
    await flow.play(1)
    const last = path()
    let wasThere = false
    part.mission = async () => {
      await new Promise(resolve => setImmediate(resolve))
      wasThere = Boolean(files.read(last))
    }
    await flow.play(3)
    assert.notEqual(path(), last)
    assert.deepEqual([wasThere, files.read(last), errors], [true, undefined, []])
  }
)

test('Quit leads to the title page', { skip }, async () => {
  const { globals, flow, press, settled } = pretend()
  flow.title()
  await settled()
  await press(0, ENTER, UP, ENTER)
  assert.equal(globals.menu, QUIT)
  await press(ENTER, 0, 0)
  assert.deepEqual([globals.interface_state, globals.menu], [MENUS, TITLE_PAGE])
})

test('without a network the player can try the same again', { skip }, async () => {
  const { globals, flow, errors, net, press, settled } = pretend()
  flow.title()
  await settled()
  await press(0, ENTER)
  net.works = false
  await press(DOWN, ENTER, 0, 0)
  flow.retry()
  await settled()
  assert.deepEqual([flow.ready, errors.length], [false, 2])
  net.works = true
  flow.retry()
  await settled()
  assert.deepEqual([globals.interface_state, globals.level_number], [PLAYING, 79])
  const before = globals.frame_counter
  // Nothing has failed since
  flow.retry()
  await press(0, 0)
  assert.ok(flow.ready && globals.frame_counter > before)
})

test('only the newest wish is carried out', { skip }, async () => {
  const { globals, flow, begun, settled } = pretend()
  void flow.play(5)
  await flow.play(1)
  await settled()
  assert.equal(globals.level_number, 1)
  assert.deepEqual(begun, [PLAYING])
})

test(
  'an error of the engine stops the game until a key brings back something whole',
  { skip },
  async () => {
    const { game, globals, flow, errors, press, settled } = pretend()
    await flow.play(1)
    await press(0, 0)
    const before = globals.frame_counter
    const { tick } = game
    game.tick = () => {
      throw new Error('unreachable')
    }
    flow.run(1e6)
    game.tick = tick
    await press(0, 0)
    assert.deepEqual([flow.ready, globals.frame_counter, errors.length], [false, before, 1])
    flow.retry()
    await settled()
    await press(0, 0)
    assert.deepEqual([flow.ready, globals.level_number], [true, 2])
  }
)

test('the Rolling Demo goes on by itself until a key', { skip }, async () => {
  const { files, game, globals, flow, begun, errors, net, press, settled, watch } = pretend()
  flow.title()
  await settled()
  await press(0, ENTER, 0)
  // Nobody has touched anything for three minutes, but there is no network
  net.works = false
  globals.menu_idle_since -= 180_000
  await press(0)
  await assert.rejects(files.load('demo 1'))
  await press(0, 0, 0)
  assert.deepEqual([globals.interface_state, globals.menu, flow.ready], [MENUS, MAIN_MENU, true])
  net.works = true
  globals.menu_idle_since -= 180_000
  await press(0)
  await files.load('demo 1')
  await press(0, 0)
  assert.deepEqual([globals.interface_state, globals.demo_number], [PLAYING, 1])
  await files.load('demo 5')
  const { turn } = game.state
  const ticks = await watch(() => globals.demo_number === 5 && flow.ready)
  assert.ok(Math.abs(ticks - (1562 - turn)) < 5, `${ticks} ticks`)
  assert.deepEqual(begun, [MENUS, PLAYING, PLAYING])
  // The land of the one after the next cannot be loaded
  net.works = false
  await watch(() => globals.demo_number === 2 && flow.ready)
  await assert.rejects(watch(() => globals.demo_number === 6))
  await settled()
  await press(0, 0, 0, 0)
  assert.deepEqual([globals.interface_state, globals.menu, flow.ready], [MENUS, MAIN_MENU, true])
  assert.deepEqual([globals.turns_per_second, errors], [12, []])
})

test('the menu comes if the next demo is late', { skip }, async () => {
  const { files, globals, flow, errors, net, press, settled, watch } = pretend()
  await flow.title()
  await press(0, ENTER, UP, UP, UP, UP, 0)
  await files.load('demo 1')
  net.late = true
  await press(ENTER)
  assert.deepEqual([globals.demo_number, flow.ready], [1, true])
  // Only the menu makes it wait, and its files are there
  await assert.rejects(watch(() => false))
  await settled()
  await press(0, 0, 0)
  assert.deepEqual([globals.interface_state, globals.menu, flow.ready], [MENUS, MAIN_MENU, true])
  assert.deepEqual(errors, [])
})

test('the Rolling Demo begins again after an error at its start', { skip }, async () => {
  const { game, globals, flow, errors, part, press, settled } = pretend()
  await flow.title()
  const { mission } = part
  part.mission = () => {
    throw new Error('once')
  }
  await press(0, ENTER, UP, UP, UP, UP, ENTER)
  assert.deepEqual([flow.ready, errors.length], [false, 1])
  part.mission = mission!
  const { turn } = game.state
  flow.retry()
  await settled()
  await press(0)
  assert.deepEqual([showsDemo(game), globals.demo_number], [true, 1])
  assert.ok(game.state.turn >= turn && turn > 0)
})

test('a mission takes the place of the Rolling Demo', { skip }, async () => {
  const { game, globals, flow, press } = pretend()
  const stands = () => {
    const { demo_flags, demo_start, turns_per_second, level_flags_1, session_flags } = globals
    const limits = game.state.frame_limiters
    return [demo_flags, demo_start, turns_per_second, level_flags_1, session_flags, limits]
  }
  await flow.play(5)
  await press(0, 0)
  const alone = stands()
  await flow.title()
  await press(0, ENTER, UP, UP, UP, UP, ENTER)
  assert.equal(globals.demo_number, 1)
  assert.equal(globals.turns_per_second, 14)
  // It is no mission of the player
  await flow.restart()
  assert.ok(showsDemo(game))
  game.events.on('mission', () => assert.ok(canSave(game)))
  await flow.play(5)
  await press(0, 0)
  assert.deepEqual([globals.level_number, ...stands()], [5, ...alone])
})

test(
  'a click that hurries has its whole tick at once, and the game stays the same',
  { skip },
  async () => {
    const played = []
    for (const hurries of [false, true]) {
      const { game, flow, part, camera, click, show } = pretend()
      await flow.play(5)
      click.hurries = hurries
      const ticks: boolean[] = []
      let [turns, early] = [0, 0]
      camera.after = left => void (early += Number(left > 0))
      part.tick = ({ turn }) => void ticks.push(turn)
      part.turn = () => void turns++
      show(1000)
      let atOnce = 0
      // At all times between two ticks
      for (let i = 0; i < 30; i++) {
        const before = ticks.length
        show(5, UP)
        atOnce += ticks.length - before
        show(80)
      }
      show(1000)
      assert.ok(hurries ? atOnce === 30 : atOnce < 10, `${atOnce} of 30`)
      assert.equal(early > 0, hurries)
      played.push({ ticks, turns, sum: checksum(game) })
    }
    assert.deepEqual(played[1], played[0])
  }
)

test('the last part of a turn is done before the next tick', () => {
  const rates = [30, 40, 60, 75, 120, 144, 240]
  assert.deepEqual(
    rates.map(rate => partsOf(25 / (1000 / rate))),
    [1, 1, 2, 2, 3, 3, 6]
  )
  // The time between two pictures is never quite the same
  assert.deepEqual([2.95, 3.05].map(partsOf), [3, 3])
})
