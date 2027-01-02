// The camera with Ctrl, Shift or Alt and a key, as in version 1.5: A and D move, and with Ctrl they turn. With the real
// engine. Needs the built engine and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { KeyPress } from '../app/parts.ts'
import { firstFile, keysOf, readFile, setKeys, writeFile } from '../app/controls/key-file.ts'
import { isBuilt, isPacked } from '../bridge/built.ts'
import { STATISTICS_OPEN } from '../bridge/situation.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
const NONE = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
const CTRL = { ctrlKey: true }
const [D, E, Y] = [68, 69, 89]
const [MOVES, TURNS, ANY] = [194, 196, 0x40]
/** Turning with the key that moves while Ctrl is held. */
const SWAPPED = 5
/** So many random files. */
const ROUNDS = Number(process.env.ROUNDS ?? 12)
const HUT = 248
const event = (code: string, more = {}) => ({
  code,
  key: code.at(-1)!.toLowerCase(),
  ...NONE,
  ...more,
})

const moreOf = (held: number) => ({
  shiftKey: Boolean(held & 1),
  ctrlKey: Boolean(held & 2),
  altKey: Boolean(held & 4),
})

async function mission(kept?: ReadonlyMap<string, string | null>) {
  const game = await begin()
  const { page, controls } = connect(game, undefined, undefined, kept)
  const button = (kind: 'mousedown' | 'mouseup', number: number, more = {}) =>
    page.fire(kind, { button: number, ...NONE, ...more })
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
    button,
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
  assert.deepEqual(keysOf(file, [TURNS]), [
    { key: D, flags: 2 },
    { key: D, flags: 3 },
  ])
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

test(
  'a file counts for what is held, in whatever order, as 1.5 asks for it',
  { skip },
  async () => {
    const { sets, fire, controls, game } = await mission()
    const settle = () => {
      for (let i = 0; i < 4; i++) {
        controls.aim()
        game.tick({ turn: false, controls: () => controls.deliver() })
      }
    }
    let seed = 7
    const random = (most: number) => (seed = (seed * 16807) % 2147483647) % most
    const HELD = [
      ['ShiftLeft', 1],
      [ctrl, 2],
      ['AltLeft', 4],
    ] as const
    const codes = new Map([
      [1, 72],
      [2, 80],
      [193, 75],
      [194, 77],
      [195, 71],
      [196, 73],
    ])
    const states = game.engine.address('keys_held')
    for (let round = 0; round < ROUNDS; round++) {
      const file = firstFile()
      const wanted: [value: number, key: number, flags: number][] = []
      for (const value of codes.keys()) {
        const keys = Array.from({ length: random(3) }, () => ({
          key: [D, E, Y][random(3)]!,
          flags: [0, 1, 2, 3, 4, ANY][random(6)]!,
        }))
        setKeys(file, [value], keys)
        for (const { key, flags } of keys) wanted.push([value, key, flags])
      }
      sets.open(writeFile(file))
      const down = new Set<string>()
      let held = 0
      for (let step = 0; step < 12; step++) {
        const [place, bit] = [...HELD, ['KeyD', 0], ['KeyE', 0], ['KeyY', 0]][random(6)] as [
          string,
          number,
        ]
        const isUp = down.delete(place)
        if (!isUp) down.add(place)
        held = isUp ? held & ~bit : held | bit
        fire(isUp ? 'keyup' : 'keydown', place, moreOf(held))
        // A press lasts a tick at least, so what comes up after it can be later
        settle()
        for (const [value, code] of codes) {
          const isDown = wanted.some(
            ([one, key, flags]) =>
              one === value &&
              down.has(`Key${String.fromCharCode(key)}`) &&
              (flags === ANY || flags === held)
          )
          assert.equal(
            game.engine.bytes[states + code]! > 0,
            isDown,
            `${round} ${step} ${value}: ${[...down]} ${JSON.stringify(wanted)}`
          )
        }
      }
      for (const place of down) fire('keyup', place)
      settle()
      for (const code of codes.values()) assert.equal(game.engine.bytes[states + code], 0)
    }
  }
)

test(
  'in a file Ctrl does not swap what the page has given, and nobody loses a key',
  { skip },
  async () => {
    const { sets, give, fire, does, shown, ownKeys } = await mission()
    const file = firstFile()
    setKeys(file, [195], [])
    setKeys(file, [SWAPPED], [{ key: 81, flags: ANY }])
    setKeys(file, [MOVES], [{ key: D, flags: ANY }])
    setKeys(file, [HUT], [{ key: D, flags: 2 }])
    sets.open(writeFile(file))
    assert.ok(give('Turn left', 'KeyP', { ...CTRL, shiftKey: true }))
    fire('keydown', 'KeyP', { ...CTRL, shiftKey: true })
    assert.match(does(), /^turns/)
    fire('keyup', 'KeyP')
    // The Hut has it
    assert.ok(!give('Turn right', 'KeyD', CTRL))
    assert.match(ownKeys.userOf(event('KeyD', CTRL), 'turn right')!, /hut/i)
    assert.equal(shown('Turn right')[0], '')
  }
)

test('the first keys: one of the keypad stays down', { skip }, async () => {
  const { fire, does, game, tick } = await mission()
  fire('keydown', 'Numpad2', { key: '2' })
  tick()
  // As the menu leaves it: the engine has forgotten all keys
  game.engine.call('forget_input')
  fire('keydown', 'KeyS')
  assert.equal(does(), 'moves')
  fire('keyup', 'KeyS')
  assert.equal(does(), 'moves', 'the keypad is still held')
  fire('keyup', 'Numpad2', { key: '2' })
  assert.equal(does(), '')
})

test('the page names a key with Shift or Alt by its place', { skip }, async () => {
  const { give, shown } = await mission()
  assert.ok(give('Turn left', 'KeyP', { altKey: true, key: '¡' }))
  assert.deepEqual(shown('Turn left'), ['Alt+P', ''])
  assert.ok(give('Turn left', 'Comma', { ...CTRL, shiftKey: true, key: '<' }))
  assert.deepEqual(shown('Turn left'), ['Ctrl+Shift+Comma', ''])
})

test('with Ctrl the camera leaves Ctrl and Shift to who has them', { skip }, async () => {
  const { give, sets, fire, does } = await mission()
  const both = { ...CTRL, shiftKey: true }
  const flagsOf = (value: number) => keysOf(readFile(sets.save())!, [value]).map(one => one.flags)
  assert.ok(give('Turn right', 'KeyP', CTRL))
  assert.deepEqual(flagsOf(TURNS), [2])
  assert.ok(give('Hut', 'KeyP', both))
  sets.open(sets.save())
  fire('keydown', 'KeyP', both)
  assert.equal(does(), '')
  fire('keyup', 'KeyP', both)
  // Also on a key that the camera has alone
  const file = firstFile()
  setKeys(file, [MOVES], [{ key: D, flags: ANY }])
  setKeys(file, [HUT], [{ key: D, flags: 3 }])
  sets.open(writeFile(file))
  assert.ok(give('Turn right', 'KeyD', CTRL))
  assert.deepEqual([flagsOf(TURNS), flagsOf(HUT)], [[2], [3]])
  fire('keydown', 'KeyD', CTRL)
  assert.match(does(), /^turns/)
  fire('keyup', 'KeyD', CTRL)
})

test('a key of the camera between two taps of a group ends them', { skip }, async () => {
  for (const between of [undefined, 'KeyW']) {
    const { fire, game, tick } = await mission()
    const { player } = game
    for (let at = player.people; at;) {
      const one = game.view('person', at)
      // Group 1
      one.selection_flags |= 2
      at = one.next_in_list
    }
    const tap = (code: string, timeStamp: number, more = {}) => {
      fire('keydown', code, { timeStamp, ...more })
      tick()
      fire('keyup', code, more)
      tick(3)
    }
    // Far from all of them
    const home = player.camera_x
    player.camera_x = (home + 0x6000) & 0xffff
    tap('Digit1', 2000)
    if (between) tap(between, 2100)
    tap('Digit1', 2200)
    tick(200)
    const far = Math.abs(((player.camera_x - home) << 16) >> 16)
    assert.equal(far < 0x2000, !between, `${between}: ${far}`)
  }
})

test(
  'the space bar, the key beside Shift and all of the keypad can be had with Ctrl',
  { skip },
  async () => {
    const { give, shown, fire, does, ownKeys } = await mission()
    for (const [i, code] of ['Space', 'IntlBackslash', 'NumpadDivide', 'NumpadDecimal'].entries()) {
      const more = { ...CTRL, key: [' ', '<', '/', '.'][i] }
      // The key below Escape on a Mac is for cheats, and has this name there
      if (code === 'IntlBackslash' && navigator.platform.startsWith('Mac')) continue
      assert.ok(give('Turn right', code, more), code)
      assert.deepEqual(shown('Turn right'), [`Ctrl+${code}`, ''])
      fire('keydown', ctrl, CTRL)
      fire('keydown', code, more)
      assert.match(does(), /^turns/, code)
      fire('keyup', code, more)
      fire('keyup', ctrl)
      assert.ok(!give('Blast', code, more), code)
      ownKeys.reset()
      assert.ok(give('Blast', code, more), code)
      assert.equal(ownKeys.press(event(code, more)), 'spell 2')
      ownKeys.reset()
    }
    // Alone the space bar turns a building, and the page says so
    assert.ok(!give('Turn right', 'Space', { key: ' ' }))
    const has = (code: string, more = {}) => ownKeys.whoHears(event(code, more), 'turn right')[0]
    assert.match(has('Space', { key: ' ' })!, /rotate building/i)
    assert.equal(has('KeyF', { shiftKey: true }), 'Full screen')
    assert.equal(has('ArrowLeft', CTRL), 'The camera')
  }
)

test('each way can have each free key with Ctrl, and then does just that', { skip }, async () => {
  const { give, fire, game, controls, ownKeys } = await mission()
  const states = game.engine.address('keys_held')
  const settle = () => {
    for (let i = 0; i < 3; i++) {
      controls.aim()
      game.tick({ turn: false, controls: () => controls.deliver() })
    }
  }
  const ways = [72, 80, 75, 77, 71, 73]
  const names = ['Forward', 'Back', 'Left', 'Right', 'Turn left', 'Turn right']
  const letters = Array.from({ length: 26 }, (_, i) => `Key${String.fromCharCode(65 + i)}`)
  for (const [i, name] of names.entries())
    for (const code of letters) {
      // The guards have it
      if (!give(name, code, CTRL)) assert.ok(ownKeys.userOf(event(code, CTRL), ''), code)
      else {
        fire('keydown', ctrl, CTRL)
        fire('keydown', code, CTRL)
        settle()
        const down = ways.filter(one => game.engine.bytes[states + one])
        assert.deepEqual(down, [ways[i]], `${name}: ${code}`)
        fire('keyup', code, CTRL)
        fire('keyup', ctrl)
        settle()
        assert.ok(!ways.some(one => game.engine.bytes[states + one]), `${name}: ${code} stays`)
      }
      ownKeys.reset()
    }
})

test('keys of the keypad have their own names', { skip }, async () => {
  const { give, shown } = await mission()
  assert.ok(give('Forward', 'Numpad1', { key: '1' }))
  assert.deepEqual(shown('Forward'), ['Numpad1', ''])
})

test(
  'a key with Shift is for who was given it, and not for who only allows Shift',
  { skip },
  async () => {
    const { give, ownKeys } = await mission()
    const shifted = { shiftKey: true }
    for (const [code, was] of [
      ['KeyF', 'full screen'],
      ['KeyT', 'find'],
      ['Digit7', 'spell 8'],
    ] as const) {
      const more = { ...shifted, key: code === 'Digit7' ? '&' : code.at(-1)! }
      assert.equal(ownKeys.press(event(code, more)), was)
      assert.ok(give('Deselect one', code, more))
      assert.equal(ownKeys.press(event(code, more)), 'deselect one')
      assert.equal(ownKeys.press(event(code)), was)
      ownKeys.reset()
    }
  }
)

test(
  'a button at the side of the mouse closes the statistics, and can be for the camera too',
  { skip },
  async () => {
    const { give, fire, button, does, tick, game } = await mission()
    const isOpen = () => Boolean(game.globals.level_flags_1 & STATISTICS_OPEN)
    fire('keydown', 'KeyI')
    tick(3)
    fire('keyup', 'KeyI')
    tick(3)
    assert.ok(isOpen())
    button('mousedown', 3)
    tick(3)
    button('mouseup', 3)
    tick(3)
    assert.ok(!isOpen())
    // First the button, which fills the screen alone, and then Ctrl
    assert.ok(give('Full screen', 'Mouse4'))
    assert.ok(give('Turn right', 'Mouse4', CTRL))
    button('mousedown', 3)
    assert.equal(does(), '')
    fire('keydown', ctrl, CTRL)
    assert.match(does(), /^turns/)
    button('mouseup', 3, CTRL)
    fire('keyup', ctrl)
    assert.equal(does(), '')
  }
)

test('the page names the one who had a key, by the event of a browser', { skip }, async () => {
  const { ownKeys, shown } = await mission()
  /** Nothing of it is its own, so a copy of it is empty. */
  const typed = (code: string, more = {}) => Object.create(event(code, more)) as KeyPress
  assert.deepEqual({ ...typed('KeyP') }, {})
  assert.equal(ownKeys.userOf(typed('KeyF', { shiftKey: true }), 'deselect one'), undefined)
  assert.equal(ownKeys.userOf(typed('KeyY', CTRL), 'deselect one'), undefined)
  assert.equal(ownKeys.userOf(typed('KeyP'), 'deselect one'), 'Pause')
  assert.equal(ownKeys.userOf(typed('KeyD', CTRL), 'deselect one'), 'Right')
  assert.ok(ownKeys.change('turn right', typed('KeyD', CTRL)))
  assert.deepEqual(shown('Turn right'), ['Ctrl+D', ''])
  assert.equal(ownKeys.userOf(typed('KeyD', CTRL), 'deselect one'), 'Turn right')
  assert.equal(ownKeys.userOf(typed('KeyD', CTRL), 'turn left'), 'Turn right')
})
