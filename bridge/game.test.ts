// Needs `python engine/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from './built.ts'
import { ignored, shown } from './events.ts'
import { Game } from './game.ts'

const skip = !isBuilt()
const program = skip ? undefined! : readProgram()
const errors: string[] = []
const newGame = () => new Game(program, { complain: (_, name) => errors.push(name) })
// Angles have 2048 steps
const distance = (game: Game, a: number, b: number) => game.engine.call('angle_distance', a, b)

const broken = () => {
  throw new Error('broken mod')
}

test('hooks run before, after and instead of a game function, and go away', { skip }, () => {
  const game = newGame()
  assert.equal(distance(game, 10, 30), 20)

  const first = game.mod()
  first.hook('angle_distance', { before: call => void (call.args[0]! -= 5) })
  first.hook('angle_distance', { after: call => void (call.result *= 2) })
  assert.equal(distance(game, 10, 30), 50)

  const second = game.mod()
  second.hook('angle_distance', { replace: (original, a, b) => original(a!, b!) + 1 })
  second.hook('angle_distance', { replace: (original, a, b) => original(a!, b!) * 10 })
  assert.equal(distance(game, 10, 30), 2 * (10 * 25 + 1))

  second.remove()
  assert.equal(distance(game, 10, 30), 50)
  first.remove()
  assert.equal(distance(game, 10, 30), 20)
})

test('a hook can skip the function, and a higher priority runs first', { skip }, () => {
  const game = newGame()
  const order: number[] = []
  game.hooks.add('angle_distance', { before: () => void order.push(1) })
  game.hooks.add('angle_distance', { before: () => void order.push(2), priority: 5 })
  game.hooks.add('angle_distance', {
    before(call) {
      call.skip = true
      call.result = 7
    },
  })
  assert.equal(distance(game, 10, 30), 7)
  assert.deepEqual(order, [2, 1])
})

test('the game itself calls the hook', { skip }, () => {
  const game = newGame()
  const seen: number[][] = []
  // request_camera_focus plans a way for the camera, which measures the angle
  game.hooks.add('angle_distance', { before: call => void seen.push([...call.args]) })
  const point = 0x700000
  game.engine.call('plan_camera_motion', point, 512)
  assert.deepEqual(seen, [[512, 0]])
})

test('an error in a mod does not stop the game', { skip }, () => {
  const game = newGame()
  game.hooks.add('angle_distance', { before: broken })
  game.hooks.add('angle_distance', { replace: broken })
  errors.length = 0
  assert.equal(distance(game, 10, 30), 20)
  assert.deepEqual(errors, ['angle_distance', 'angle_distance'])
})

test('a mission does not start without its files', { skip }, () => {
  assert.throws(() => newGame().start(5, 'single'), /Mission 5: .* is not loaded/)
})

test('events carry the arguments of the engine', { skip }, () => {
  const game = newGame()
  const cues: number[] = []
  game.events.on('play_sound', (_object, cue) => cues.push(cue))
  game.view('tribe', game.engine.address('game_state') + 0x50).people = 0
  game.engine.call('selection_voices', game.engine.address('game_state') + 0x50, 0x700000, 1)
  assert.deepEqual(cues, [0x58])
})

test('an order waits in the slot of the turn, and the first one wins', { skip }, () => {
  const game = newGame()
  game.order(0x57, 3, 4)
  game.order(0x48, 1, 2)
  const slot = game.view('order_packet', game.engine.address('temp_tribe_command_buffer'))
  assert.deepEqual([slot.command, slot.arg1, slot.arg2], [0x57, 3, 4])
})

test(
  'every function outside the engine is an event, an answer, or left out on purpose',
  { skip },
  () => {
    const game = newGame()
    const unknown = Object.entries(program.description.functions)
      .filter(([name, { outside }]) => outside && !(name in shown) && !(name in game.answers))
      .map(([name]) => name)
      .filter(name => !ignored.has(name))
    assert.deepEqual(unknown, [])
    const own = new Set(['mission', 'tick'])
    const { functions, others } = program.description
    const gone = Object.keys(shown).filter(
      name => !(name in functions || name in others || own.has(name))
    )
    assert.deepEqual(gone, [])
  }
)

test('a text is read again once it has changed', { skip }, () => {
  const game = newGame()
  const at = game.engine.allocate(16)
  for (const words of ['Hut', 'Hut', 'Huts', 'Hu', 'Hat', ''])
    assert.equal((write(game, at, words), game.words(at)), words)
  assert.equal(game.words(0), '')
})
const write = ({ engine }: Game, at: number, words: string) =>
  [...`${words}\0`].forEach((one, i) => engine.data.setUint16(at + 2 * i, one.charCodeAt(0), true))
