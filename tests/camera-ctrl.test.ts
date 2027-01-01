// The camera with Ctrl, Shift or Alt and a key, as in version 1.5: A and D move, and with Ctrl they turn. With the real
// engine. Needs the built engine and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { firstFile, keysOf, readFile, setKeys, writeFile } from '../app/controls/key-file.ts'
import { isBuilt, isPacked } from '../bridge/built.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
const NONE = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
const CTRL = { ctrlKey: true }
const [D, MOVES, TURNS, ANY] = [68, 194, 196, 0x40]
const event = (code: string, more = {}) => ({
  code,
  key: code.at(-1)!.toLowerCase(),
  ...NONE,
  ...more,
})

async function mission(kept?: ReadonlyMap<string, string | null>) {
  const game = await begin()
  const { page, controls } = connect(game, undefined, undefined, kept)
  game.engine.call('set_up_menus')
  const { ownKeys } = controls
  const { player } = game
  let ticks = 0
  const tick = (count = 1) => {
    for (; count; count--) {
      controls.move(0.025)
      controls.aim()
      game.tick({ turn: ticks++ % 3 === 0, controls: () => controls.deliver() })
    }
  }
  const rowOf = (name: string) => ownKeys.list().find(one => one.name === name)!
  const prevented: string[] = []
  const fire = (kind: 'keydown' | 'keyup', code: string, more = {}) =>
    page.fire(kind, {
      ...event(code, more),
      ...(code.startsWith('Control') && { key: 'Control' }),
      preventDefault: () => void prevented.push(`${kind} ${code}`),
    })
  /** What the camera does in some ticks: whether it moves, and whether it turns. */
  const does = (count = 12) => {
    // The camera rolls on for a moment
    tick(40)
    const { camera_x: x, camera_y: y, camera_angle: angle } = player
    tick(count)
    const moves = player.camera_x !== x || player.camera_y !== y
    const turned = ((player.camera_angle - angle) << 21) >> 21
    return [moves && 'moves', turned && `turns ${Math.sign(turned)}`].filter(Boolean).join()
  }
  return {
    game,
    controls,
    ownKeys,
    sets: ownKeys.sets!,
    tick,
    fire,
    does,
    prevented,
    give: (name: string, code: string, more = {}, second = false) =>
      ownKeys.change(rowOf(name).action, event(code, more), second),
    shown: (name: string) => [rowOf(name).key, rowOf(name).second],
  }
}
const ctrl = 'ControlLeft'

test('A and D move, and turn with Ctrl, whichever goes down first', { skip }, async () => {
  const { give, shown, fire, does, prevented, ownKeys } = await mission()
  assert.ok(give('Turn left', 'KeyA', CTRL))
  assert.ok(give('Turn right', 'KeyD', CTRL))
  assert.deepEqual(['Left', 'Right', 'Turn left', 'Turn right'].map(shown), [
    ['A', ''],
    ['D', ''],
    ['Ctrl+A', ''],
    ['Ctrl+D', ''],
  ])
  assert.equal(does(), '')
  fire('keydown', 'KeyD')
  assert.equal(does(), 'moves')
  fire('keydown', ctrl, CTRL)
  const right = does()
  assert.match(right, /^turns/)
  fire('keyup', ctrl)
  assert.equal(does(), 'moves')
  fire('keyup', 'KeyD')
  assert.equal(does(), '')
  fire('keydown', ctrl, CTRL)
  fire('keydown', 'KeyA', CTRL)
  const left = does()
  assert.match(left, /^turns/)
  assert.notEqual(left, right)
  // The browser would mark everything, or ask for a bookmark
  assert.ok(prevented.includes('keydown KeyA'))
  fire('keyup', 'KeyA', CTRL)
  fire('keyup', ctrl)
  assert.equal(does(), '')
  // With Shift it is faster, and no other key
  fire('keydown', 'KeyD', { shiftKey: true, ctrlKey: true })
  assert.equal(does(), right)
  fire('keyup', 'KeyD')
  // Q and E are free now, and the camera gets its first keys back
  ownKeys.reset()
  assert.deepEqual(shown('Turn left'), ['Q', ''])
  assert.deepEqual(shown('Left'), ['A', ''])
})

test('such a key is had by one action only, and stays after a reload', { skip }, async () => {
  const { give, shown, ownKeys } = await mission()
  assert.ok(give('Turn right', 'KeyD', CTRL))
  // It belongs to the camera, also for the others
  assert.ok(!give('Blast', 'KeyD', CTRL))
  assert.equal(ownKeys.userOf(event('KeyD', CTRL), 'spell 2'), 'Turn right')
  assert.ok(!give('Blast', 'KeyD', { altKey: true }))
  // A letter that does something else alone
  assert.ok(give('Turn left', 'KeyP', CTRL))
  assert.deepEqual(
    [shown('Pause'), shown('Turn left')],
    [
      ['P', ''],
      ['Ctrl+P', ''],
    ]
  )
  assert.ok(!give('Blast', 'KeyP', CTRL))
  // Ctrl and a digit is a group
  assert.ok(!give('Turn left', 'Digit1', CTRL))
  // They change places
  assert.ok(give('Turn left', 'KeyD', CTRL))
  assert.deepEqual(
    [shown('Turn left'), shown('Turn right')],
    [
      ['Ctrl+D', ''],
      ['Ctrl+P', ''],
    ]
  )
  const kept = new Map(
    ['own keys', 'mod keys', 'camera keys', 'key set'].map(name => [
      name,
      localStorage.getItem(name),
    ])
  )
  const again = await mission(kept)
  assert.deepEqual(
    [again.shown('Turn left'), again.shown('Turn right'), again.shown('Pause')],
    [
      ['Ctrl+D', ''],
      ['Ctrl+P', ''],
      ['P', ''],
    ]
  )
  again.fire('keydown', ctrl, CTRL)
  again.fire('keydown', 'KeyP', CTRL)
  assert.match(again.does(), /^turns/)
  again.fire('keyup', 'KeyP', CTRL)
  again.fire('keyup', ctrl)
  assert.equal(again.does(), '')
})

test('a file of 1.5 with Ctrl for the camera does what it does there', { skip }, async () => {
  const { sets, fire, does, shown } = await mission()
  const file = firstFile()
  setKeys(file, [MOVES], [{ key: D, flags: 0 }])
  setKeys(file, [TURNS], [{ key: D, flags: 2 }])
  const text = writeFile(file)
  assert.deepEqual(sets.open(text)!.left, [])
  assert.deepEqual(
    [shown('Right'), shown('Turn right')],
    [
      ['D', ''],
      ['Ctrl+D', ''],
    ]
  )
  assert.equal(sets.save(), text)
  fire('keydown', 'KeyD')
  assert.equal(does(), 'moves')
  fire('keydown', ctrl, CTRL)
  assert.match(does(), /^turns/)
  fire('keyup', ctrl)
  // There a key without a word about Shift does not count with it
  fire('keydown', 'ShiftLeft', { shiftKey: true })
  assert.equal(does(), '')
  fire('keyup', 'ShiftLeft')
  fire('keyup', 'KeyD')
  // Whatever is held: then it does both
  setKeys(file, [MOVES], [{ key: D, flags: ANY }])
  sets.open(writeFile(file))
  fire('keydown', ctrl, CTRL)
  fire('keydown', 'KeyD', CTRL)
  assert.match(does(), /^moves,turns/)
})

test('what the page has with Ctrl goes into a file for 1.5, and comes back', { skip }, async () => {
  const { give, sets, controls, shown, fire, does } = await mission()
  assert.ok(give('Turn right', 'KeyD', CTRL))
  const text = sets.save()
  const file = readFile(text)!
  // Not "any" for D alone, or 1.5 would move and turn
  assert.deepEqual(keysOf(file, [MOVES]), [
    { key: D, flags: 0 },
    { key: D, flags: 1 },
  ])
  assert.deepEqual(keysOf(file, [TURNS]), [{ key: D, flags: 2 }])
  controls.ownKeys.reset()
  assert.deepEqual(sets.open(text)!.left, [])
  assert.deepEqual(
    [shown('Right'), shown('Turn right'), shown('Left')],
    [
      ['D', ''],
      ['Ctrl+D', ''],
      ['A', ''],
    ]
  )
  assert.equal(sets.save(), text)
  fire('keydown', 'KeyD', { shiftKey: true })
  assert.equal(does(), 'moves')
  fire('keydown', ctrl, CTRL)
  assert.match(does(), /^turns/)
  fire('keyup', ctrl)
  fire('keyup', 'KeyD')
  // A change on the page goes into the file
  assert.ok(give('Turn left', 'KeyA', CTRL))
  fire('keydown', 'KeyA', CTRL)
  assert.match(does(), /^turns/)
  fire('keyup', 'KeyA')
  fire('keydown', 'KeyA')
  assert.equal(does(), 'moves')
})
