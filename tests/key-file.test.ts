// The key file of version 1.5 and the sets of keys, with the real engine. Needs the built engine and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OwnActions } from '../app/controls/actions.ts'
import {
  firstFile,
  keysOf,
  readFile,
  renewed,
  setKeys,
  writeFile,
} from '../app/controls/key-file.ts'
import { isBuilt, isPacked } from '../bridge/built.ts'
import { learnLayout } from '../app/controls/layout.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
const [SPELL_IN_HAND, ANY] = [13, 0x40]

/** Not those of the beginning. */
const HABITS = { camera: true, wheel: false }

/** A file as players of 1.5 have them: some other keys, and W, A, S, D for the camera. `is16`: an older one. */
function players(is16 = false) {
  const file = firstFile()
  const give = (value: number, key: string | number, flags = 0) =>
    setKeys(file, [value], [{ key: typeof key === 'string' ? key.charCodeAt(0) : key, flags }])
  give(1, 'W', ANY)
  give(2, 'S', ANY)
  give(195, 'A', ANY)
  give(196, 'D', ANY)
  // Blast, Lightning, Swarm whatever is held, scatter, the hut with Ctrl, statistics below Escape's right
  give(227, 'Q')
  give(228, 'E')
  give(230, 'C', ANY)
  give(186, 'F')
  give(248, 'Q', 2)
  give(92, 'O', 1)
  // The places of the camera give way
  for (const value of [30, 31, 32, 33, 34, 35, 36, 37]) setKeys(file, [value], [])
  // Shaman and deselect on the side of the mouse, and world view at once with Tab
  give(247, 259)
  give(256, 260)
  give(257, 260, 2)
  give(191, 9, 1)
  // A chat for the team
  give(88, 'U')
  if (is16) {
    const table = file.ControlTable
    table.VERSION = 16
    for (const [name, list] of Object.entries(table.Actions))
      table.Actions[name] = list.filter(({ Value }) => Value < 258)
    for (const list of Object.values(table.Actions))
      for (const one of list) if ([42, 43, 87].includes(one.Value)) one.Flags = 0
  }
  return file
}

/** `bind`: a mod of a page that begins with the original keys wants this one. */
async function mission(bind?: string, kept?: ReadonlyMap<string, string | null>) {
  const game = await begin()
  const { page, controls } = connect(game, undefined, undefined, kept)
  if (bind) controls.originalKeys = true
  if (bind) controls.actions!.bind('mine', { label: 'Mine', key: bind })
  game.engine.call('set_up_menus')
  const { ownKeys } = controls
  let ticks = 0
  const tick = (count = 1) => {
    for (; count; count--) {
      controls.move(0.025)
      controls.aim()
      game.tick({ turn: ticks++ % 3 === 0, controls: () => controls.deliver() })
    }
  }
  const shown = (name: string) => {
    const { key, second } = ownKeys.list().find(one => one.name === name)!
    return second ? `${key} or ${second}` : key
  }
  return { game, page, controls, sets: ownKeys.sets!, ownKeys, tick, shown }
}

test('a file is written as 1.5 writes it', () => {
  const file = firstFile()
  const text = writeFile(file)
  const { ControlTable: table } = file
  assert.deepEqual(Object.keys(table), ['VERSION', 'Actions', 'HoldActions', 'keyCount'])
  assert.deepEqual([table.VERSION, table.keyCount, table.HoldActions.length], [17, 261, 14])
  assert.deepEqual(Object.keys(table.Actions).slice(0, 3), ['value0', 'value1', 'value2'])
  assert.equal(Object.keys(table.Actions).at(-1), 'value260')
  // Its lists lie with their key, and its words are in this order
  assert.match(
    text,
    /^\{\n {4}"ControlTable": \{\n {8}"VERSION": 17,\n {8}"Actions": \{\n {12}"value0": \[\n/
  )
  assert.match(text, /"value1": \[\],\n/)
  const P = table.Actions.value80!
  assert.deepEqual(P, [
    {
      Value: 15,
      ActionFlags: 9,
      KeyValue: 80,
      ShiftFlags: 0,
      Function: 0,
      Flags: 0,
      KeyModifier: 0,
    },
  ])
  for (const [name, list] of Object.entries(table.Actions))
    for (const one of list) assert.equal(`value${one.KeyValue}`, name)
  // Shift, Ctrl, Alt and all others
  const choices = [126, 65, 138, 100, 223].map(
    value =>
      Object.values(table.Actions)
        .flat()
        .find(one => one.Value === value)!.KeyModifier
  )
  assert.deepEqual(choices, [3, 3, 2, 1, 8])
  assert.deepEqual(readFile(text), file)
})

test('what is no such file is refused', () => {
  const good = writeFile(firstFile())
  const wrong = [
    '',
    'x',
    'null',
    '[]',
    '{}',
    '{"ControlTable":null}',
    good.slice(0, -10),
    good.replace('"HoldActions"', '"Hold"'),
    good.replace('"KeyValue": 80', '"KeyValue": "80"'),
    good.replace('"KeyValue": 80', '"KeyValue": -1'),
    good.replace('"value3": []', '"value3": [null]'),
    good.replace('"value3"', '"__proto__"'),
    ' '.repeat(1_000_001),
  ]
  for (const [i, text] of wrong.entries()) assert.equal(readFile(text), undefined, `${i}`)
})

test('a file of a player comes out as it came in', { skip }, async () => {
  const { sets, shown } = await mission()
  const first = writeFile(firstFile())
  assert.deepEqual(sets.open(first), { left: [], wrong: 0 })
  // There nothing is on U and on the spells at first
  assert.equal(sets.now, undefined)
  assert.ok(sets.isOriginal)
  assert.equal(sets.save(), first)

  const text = writeFile(players())
  assert.deepEqual(sets.open(text), { left: [], wrong: 0 })
  assert.equal(sets.save(), text)
  assert.equal(sets.now, undefined)
  assert.deepEqual(
    ['Forward', 'Turn left', 'Blast', 'Scatter people', 'Hut', 'Swarm', 'Select Shaman'].map(shown),
    ['W', 'A', 'Q', 'F', 'Ctrl+Q', 'C', 'Mouse4']
  )
  assert.deepEqual(['Deselect one', 'Deselect five', 'Go to marker 1'].map(shown), [
    'Mouse5',
    'Ctrl+Mouse5',
    '',
  ])
})

test('an older file becomes one that 1.5 takes today', { skip }, async () => {
  const { sets, shown } = await mission()
  const text = writeFile(players(true))
  assert.deepEqual(sets.open(text), { left: [], wrong: 0 })
  assert.equal(shown('Blast'), 'Q')
  const now = readFile(sets.save())!
  assert.equal(now.ControlTable.VERSION, 17)
  assert.deepEqual(now, renewed(readFile(text)!))
  // Four more for the camera
  assert.equal(now.ControlTable.keyCount, 265)
  assert.deepEqual(keysOf(now, [227]), [{ key: 81, flags: 0 }])
})

test('the keys of a file do what they do in 1.5', { skip }, async () => {
  const { game, page, sets, tick } = await mission()
  const { globals, player } = game
  for (const spell of [2, 5]) game.engine.call('set_spell_stock', globals.player_tribe, spell, 2)
  sets.open(writeFile(players()))
  const tap = (code: string, more = {}) => {
    page.fire('keydown', { code, key: code.at(-1)!.toLowerCase(), ...more })
    tick()
    page.fire('keyup', { code, key: code.at(-1)!.toLowerCase() })
    tick(6)
  }
  tap('KeyQ')
  assert.deepEqual([globals.pointer_tool, globals.selected_spell], [SPELL_IN_HAND, 2])
  // Whatever is held
  tap('KeyC', { altKey: true })
  assert.deepEqual([globals.pointer_tool, globals.selected_spell], [SPELL_IN_HAND, 5])
  page.fire('mousedown', { button: 3 })
  tick(3)
  page.fire('mouseup', { button: 3 })
  tick(6)
  assert.equal(player.selected_count, 1)
  page.fire('mousedown', { button: 4 })
  tick(3)
  page.fire('mouseup', { button: 4 })
  tick(6)
  assert.equal(player.selected_count, 0)
  // Tab, with the Shift that the engine looks for itself
  page.fire('keydown', { code: 'ShiftLeft', key: 'Shift', shiftKey: true })
  tick()
  page.fire('keydown', { code: 'Tab', key: 'Tab', shiftKey: true })
  tick(3)
  page.fire('keyup', { code: 'Tab', key: 'Tab' })
  page.fire('keyup', { code: 'ShiftLeft', key: 'Shift' })
  tick(3)
  assert.equal(globals.draw_mode, 2)
})

test('what cannot be had is told, and the rest is there', { skip }, async () => {
  const { sets, shown } = await mission()
  const file = players()
  // Esc, and two that two want
  setKeys(file, [228], [{ key: 27, flags: 0 }])
  setKeys(file, [229], [{ key: 81, flags: 0 }])
  setKeys(
    file,
    [15],
    ['P', 'I', 'J'].map(key => ({ key: key.charCodeAt(0), flags: 0 }))
  )
  const left = sets.open(writeFile(file))!.left
  assert.deepEqual(left.toSorted(), ['Lightning: key 27', 'Tornado: Q'])
  assert.deepEqual([shown('Pause'), shown('Blast'), shown('Lightning')], ['P or I', 'Q', ''])
  // They stay in the file
  const back = readFile(sets.save())!
  assert.deepEqual(keysOf(back, [228]), [{ key: 27, flags: 0 }])
  assert.equal(sets.open('no file'), undefined)
  assert.equal(shown('Blast'), 'Q', 'and nothing has changed')
})

test('a key that is changed after that goes into the file', { skip }, async () => {
  const { sets, ownKeys, shown } = await mission()
  sets.open(writeFile(players()))
  const blast = ownKeys.list().find(({ name }) => name === 'Blast')!
  const none = { shiftKey: false, ctrlKey: false, altKey: true, metaKey: false }
  assert.ok(ownKeys.change(blast.action, { code: 'KeyB', key: 'b', ...none }))
  const now = readFile(sets.save())!
  assert.deepEqual(keysOf(now, [227]), [{ key: 66, flags: 4 }])
  assert.deepEqual(keysOf(now, [88]), [{ key: 85, flags: 0 }], 'the chat of a team')
  assert.equal(shown('Chat with your team'), 'U')
  ownKeys.clear(blast.action)
  const then = readFile(sets.save())!
  assert.deepEqual(keysOf(then, [227]), [])
  assert.equal(then.ControlTable.keyCount, 265)
})

const keysNow = ({ ownKeys }: Awaited<ReturnType<typeof mission>>) =>
  ownKeys.list().map(({ name, key, second }) => `${name}: ${key} ${second}`)

test('a file brings all keys of ours to somebody else', { skip }, async () => {
  const one = await mission()
  const usual = keysNow(one)
  for (const name of one.sets.names) {
    one.sets.choose(name)
    assert.equal(one.sets.now, name)
    const none = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
    assert.ok(one.ownKeys.change('idle', { code: 'KeyO', key: 'o', ...none }))
    assert.ok(one.ownKeys.change(15, { code: 'F6', key: 'F6', ...none }, true))
    assert.equal(one.sets.now, undefined)
    const other = await mission()
    assert.deepEqual(other.sets.open(one.sets.save())!.left, [], name)
    assert.deepEqual(keysNow(other), keysNow(one), name)
    assert.equal(other.sets.isOriginal, one.sets.isOriginal)
  }
  one.sets.choose('W A S D')
  assert.deepEqual(keysNow(one), usual)
})

test('a set is there after a reload, and a change makes it an own one', { skip }, async () => {
  const { sets, controls, shown } = await mission()
  sets.choose('Spells on letters and mouse buttons')
  assert.deepEqual(
    ['Forward', 'Turn left', 'Blast', 'Scatter people', 'Full screen', 'Hut', 'Deselect five'].map(
      shown
    ),
    ['W', '', 'Q', 'F', '', 'Ctrl+Q', 'Ctrl+Mouse5']
  )
  const kept = new Map(
    ['own keys', 'mod keys', 'camera keys', 'key set'].map(name => [
      name,
      localStorage.getItem(name),
    ])
  )
  const before = controls.ownKeys.list()
  const game2 = await begin()
  const { controls: third } = connect(game2, undefined, undefined, kept)
  game2.engine.call('set_up_menus')
  assert.deepEqual(third.ownKeys.list(), before)
  assert.equal(third.ownKeys.sets!.now, 'Spells on letters and mouse buttons')
  third.ownKeys.clear('spell 2')
  assert.equal(third.ownKeys.sets!.now, undefined)
})

const key = (letter: string, flags = 0) => ({ key: letter.charCodeAt(0), flags })
test('what could not be taken is still there after saving', { skip }, async () => {
  const { sets, ownKeys } = await mission()
  const file = players()
  // A third key, one that two want, one of the browser, and flags that we write in another way
  setKeys(file, [15], [key('P'), key('I'), key('J')])
  setKeys(file, [229], [key('Q')])
  setKeys(file, [227], [key('Q')])
  setKeys(file, [91], [{ key: 122, flags: 0 }])
  setKeys(file, [132], [key('1', 16), key('M', 16)])
  setKeys(file, [1], [key('W', 0)])
  const text = writeFile(file)
  const { left } = sets.open(text)!
  assert.ok(left.length > 0, 'of two without a moment the first one has the key')
  assert.equal(sets.save(), text)
  // Another change does not touch them
  ownKeys.clear('spell 3')
  const back = readFile(sets.save())!
  assert.deepEqual(keysOf(back, [229]), [key('Q')])
  assert.deepEqual(keysOf(back, [228]), [])
})

test('keys of the browser work too, and a key can move and turn at once', { skip }, async () => {
  const { sets, shown } = await mission()
  const file = players()
  setKeys(file, [227], [{ key: 116, flags: 0 }])
  setKeys(file, [228], [{ key: 122, flags: 0 }])
  setKeys(file, [193], [{ key: 65, flags: ANY }])
  setKeys(file, [2], [{ key: 9, flags: ANY }])
  const left = sets.open(writeFile(file))!.left
  assert.deepEqual(left, [])
  assert.deepEqual(['Left', 'Turn left', 'Back', 'Blast', 'Lightning'].map(shown), [
    'A',
    'A',
    'Tab',
    'F5',
    'F11',
  ])
})

test('strange words behind a file bring no keys', { skip }, async () => {
  const { sets, shown } = await mission()
  const keys = {
    find: 'Shift+Ctrl+B',
    'find (2)': 'Hi+Ctrl+Y',
    idle: 'Ctrl+Nonsense',
    'take down': 'F5',
    __proto__: 'O',
    constructor: 'O',
  }
  sets.open(writeFile({ ...firstFile(), Stonehead: { modern: true, keys } }))
  assert.equal(shown('Go to the selected'), 'Ctrl+Shift+B')
  // These have what they had at first
  assert.deepEqual([shown('Next idle Brave'), shown('Dismantle building')], ['J', 'Shift+K'])
  const many = firstFile()
  for (let i = 0; i < 3000; i++)
    many.ControlTable.HoldActions.push(many.ControlTable.HoldActions[0]!)
  assert.equal(readFile(writeFile(many)), undefined)
})

test('a mod keeps its key when a file or a set comes', { skip }, async () => {
  const { sets, controls, ownKeys, shown } = await mission()
  controls.actions!.bind('zoom mod', { label: 'Zoom mod', key: 'F7' })
  const none = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
  assert.ok(ownKeys.change('zoom mod', { code: 'Slash', key: '/', ...none }))
  for (const name of sets.names) {
    sets.choose(name)
    assert.equal(shown('Zoom mod'), 'Slash')
    assert.equal(sets.now, name)
  }
  sets.open(writeFile(firstFile()))
  assert.equal(shown('Zoom mod'), 'Slash')
  const file = firstFile()
  setKeys(file, [227], [{ key: 191, flags: 0 }])
  assert.deepEqual(sets.open(writeFile(file))!.left, ['Zoom mod: Slash'])
})

test('the chat of a team and the beacon have the keys of 1.5', { skip }, async () => {
  const one = await mission()
  const keys = () =>
    ['Chat with your team', 'Show your team a place', 'Toggle level statistics'].map(one.shown)
  // I is for information beside W, A, S and D
  assert.deepEqual(keys(), ['K', 'O', 'I'])
  one.sets.choose('Original and 1.5')
  assert.deepEqual(keys(), ['K', 'I', 'S'])
  assert.equal(one.sets.now, 'Original and 1.5')
  const file = readFile(one.sets.save())!
  assert.deepEqual([keysOf(file, [88])[0]!.key, keysOf(file, [215])[0]!.key], [75, 73])
  one.sets.choose('W A S D')
  assert.deepEqual(keys(), ['K', 'O', 'I'])
  // What the player has chosen stays
  one.ownKeys.change('beacon', {
    code: 'KeyX',
    key: 'x',
    ctrlKey: true,
    shiftKey: false,
    altKey: false,
    metaKey: false,
  })
  one.controls.originalKeys = true
  assert.equal(keys()[1], 'Ctrl+X')
})

test(
  'a mod that wants the key of the beacon does not get it, whenever it comes',
  { skip },
  async () => {
    const { controls, ownKeys, shown } = await mission()
    controls.originalKeys = true
    controls.actions!.bind('mine', { label: 'Mine', key: 'I' })
    assert.deepEqual([shown('Show your team a place'), shown('Mine')], ['I', ''])
    ownKeys.reset()
    assert.deepEqual([shown('Show your team a place'), shown('Mine')], ['I', ''])
    // The page was loaded with the original keys, and the game has told nobody yet
    const { controls: later } = await mission('I')
    const keyOf = (name: string) => later.ownKeys.list().find(one => one.name === name)!.key
    assert.deepEqual([keyOf('Show your team a place'), keyOf('Mine')], ['I', ''])
  }
)

test('own keys come back after a set, a file or Reset', { skip }, async () => {
  const one = await mission()
  const { sets, ownKeys } = one
  const none = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
  assert.equal(sets.kept, 0)
  sets.choose('Original and 1.5')
  sets.keep(HABITS)
  sets.choose('W A S D')
  assert.equal(sets.kept, 0, 'a set is nothing of his own')
  const action = (name: string) => ownKeys.list().find(row => row.name === name)!.action
  assert.ok(ownKeys.change(action('Blast'), { code: 'KeyX', key: 'x', ...none, ctrlKey: true }))
  assert.ok(
    ownKeys.change(action('Pause'), { code: 'KeyP', key: 'p', ...none, altKey: true }, true)
  )
  assert.ok(ownKeys.change('move forward', { code: 'Mouse5', key: 'Mouse5', ...none }))
  // What a file does not know, and the key of a mod that a set takes
  assert.ok(ownKeys.change(action('Lightning'), { code: 'CapsLock', key: 'CapsLock', ...none }))
  one.controls.actions!.bind('zoom mod', { label: 'Zoom mod', key: 'F7' })
  assert.ok(ownKeys.change('zoom mod', { code: 'KeyR', key: 'r', ...none, ctrlKey: true }))
  const before = keysNow(one)
  const brings = (place = 0) => {
    assert.deepEqual(sets.bringOwn(place), { gone: [], habits: HABITS })
    assert.deepEqual(keysNow(one), before)
    assert.equal(sets.now, undefined)
  }
  for (const name of sets.names) sets.choose(name, HABITS)
  assert.notDeepEqual(keysNow(one), before)
  brings()
  assert.equal(sets.kept, 0, 'it is what he has now')
  sets.keep(HABITS)
  ownKeys.reset()
  brings()
  sets.open(writeFile(firstFile()), HABITS)
  // A change during the try is another one, and takes the place of nothing
  ownKeys.clear(action('Blast'))
  sets.choose('W A S D', HABITS)
  assert.equal(sets.kept, 2)
  brings(1)
  assert.equal(sets.kept, 1)
  // Not more than three, and none twice
  for (const digit of ['7', '8', '9', '6', '5']) {
    const press = { code: `Digit${digit}`, key: digit, ...none, ctrlKey: true, altKey: true }
    ownKeys.change(action('Blast'), press)
    sets.choose('W A S D')
  }
  assert.equal(sets.kept, 3)
  // Broken ones are none, and change nothing
  const last = keysNow(one)
  const [good] = JSON.parse(localStorage.getItem('kept keys')!) as Record<string, unknown>[]
  const broken: unknown[] = [{}, 5, null, [[]], firstFile(), [{ ...good, moves: 'x' }], good]
  for (const name of ['original', 'camera', 'wheel', 'moves', 'rows', 'actions'])
    for (const value of [null, 5, { Blast: 5 }]) broken.push([{ ...good, [name]: value }])
  for (const value of broken) {
    localStorage.setItem('kept keys', JSON.stringify(value))
    assert.equal(sets.kept, 0, JSON.stringify(value).slice(0, 80))
    assert.deepEqual(sets.bringOwn(0).gone, [])
    assert.deepEqual(keysNow(one), last)
  }
  // Kept before the wheel had a switch
  localStorage.setItem('kept keys', JSON.stringify([{ ...good, camera: true, wheel: undefined }]))
  assert.deepEqual(sets.bringOwn(0).habits, { camera: true, wheel: true })
})

test(
  'the page names what a file has and we do not, and knows its key for dismantling',
  { skip },
  async () => {
    const { sets, shown } = await mission()
    const file = firstFile()
    assert.deepEqual(sets.open(writeFile(file)), { left: [], wrong: 0 }, 'nothing is new')
    assert.equal(shown('Dismantle building'), 'Shift+K', 'Alt and a click is no key')
    setKeys(file, [226], [{ key: 86, flags: 2 }])
    setKeys(file, [16], [{ key: 87, flags: 2 }])
    // The player adds a key to the click
    const dismantle = file.ControlTable.Actions.value256!.find(({ Value }) => Value === 110)!
    file.ControlTable.Actions.value88!.push({
      ...dismantle,
      KeyValue: 88,
      ShiftFlags: 2,
      KeyModifier: 1,
    })
    // And moves with an arrow
    file.ControlTable.HoldActions.find(({ KeyValue }) => KeyValue === 37)!.Value = 3
    const text = writeFile(file)
    assert.deepEqual(sets.open(text)!.left.toSorted(), [
      'Action 16: Ctrl+W',
      'Picture of the screen: Ctrl+V',
    ])
    assert.equal(shown('Dismantle building'), 'Ctrl+X')
    assert.equal(sets.save(), text, 'all of it stays in the file')
  }
)

test('an entry in the wrong list goes into the right one', { skip }, async () => {
  const { sets, shown } = await mission()
  const file = firstFile()
  const blast = file.ControlTable.Actions.value0!.find(({ Value }) => Value === 227)!
  // As somebody does it who reads only half of the guide
  Object.assign(blast, { KeyValue: 81, ShiftFlags: 0, KeyModifier: 0 })
  assert.deepEqual(sets.open(writeFile(file)), { left: [], wrong: 1 })
  assert.equal(shown('Blast'), 'Q')
  const { Actions } = readFile(sets.save())!.ControlTable
  assert.ok(Actions.value81!.some(({ Value }) => Value === 227))
  assert.ok(!Actions.value0!.some(({ Value }) => Value === 227))
})

/** Screenshot, which we do not have, with Ctrl, and Blast with Alt. */
function fileWith(code: number) {
  const file = firstFile()
  setKeys(file, [226], [{ key: code, flags: 2 }])
  setKeys(file, [227], [{ key: code, flags: 4 }])
  return writeFile(file)
}
test(
  'files that are tried push out no keys of the player, and each has its own file',
  { skip },
  async () => {
    const one = await mission()
    const { sets, ownKeys, shown } = one
    const none = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
    sets.open(fileWith(74))
    ownKeys.change('idle', { code: 'KeyX', key: 'x', ...none, ctrlKey: true })
    const [mine, saved] = [keysNow(one), sets.save()]
    for (const code of [75, 76, 77, 78, 79, 80]) sets.open(fileWith(code))
    assert.equal(sets.kept, 3)
    assert.equal(shown('Blast'), 'Alt+P')
    sets.bringOwn(2)
    assert.deepEqual(keysNow(one), mine)
    assert.equal(sets.save(), saved, 'with what only its own file had')
  }
)

test('on a French keyboard the camera has the letters that are on its keys', { skip }, async () => {
  const french = [
    ['KeyQ', 'a'],
    ['KeyW', 'z'],
    ['KeyA', 'q'],
    ['KeyZ', 'w'],
    ['KeyS', 's'],
    ['KeyD', 'd'],
    ['Semicolon', 'm'],
  ] as [string, string][]
  const { sets, ownKeys, controls, page, tick } = await mission()
  const forward = () => ownKeys.list().find(({ name }) => name === 'Forward')!.key
  const inFile = () => keysOf(readFile(sets.save())!, [1])[0]!.key
  assert.deepEqual([forward(), inFile()], ['W', 87])
  learnLayout(french)
  try {
    assert.deepEqual([forward(), inFile()], ['Z', 90], 'the same key has another letter')
    const file = firstFile()
    setKeys(file, [1], [{ key: 90, flags: 0x40 }])
    setKeys(file, [193, 3], [{ key: 81, flags: 0x40 }])
    sets.open(writeFile(file))
    assert.equal(forward(), 'Z')
    controls.originalKeys = true
    tick(3)
    page.fire('keydown', { code: 'KeyW', key: 'z' })
    tick(10)
    page.fire('keyup', { code: 'KeyW', key: 'z' })
    assert.equal(
      ownKeys.userOf(
        {
          code: 'KeyW',
          key: 'z',
          shiftKey: false,
          ctrlKey: false,
          altKey: false,
          metaKey: false,
        },
        'shaman'
      ),
      'Forward'
    )
    // A and W are free there, though an American keyboard has them where the camera is
    setKeys(file, [227], [{ key: 65, flags: 0 }])
    setKeys(file, [229], [{ key: 87, flags: 0 }])
    // Z was for the first marker, and W stands for it while the camera has Z
    setKeys(file, [34, 30], [])
    assert.deepEqual(sets.open(writeFile(file))!.left, [])
    const spells = () =>
      ['Blast', 'Tornado'].map(name => ownKeys.list().find(one => one.name === name)!.key)
    assert.deepEqual(spells(), ['A', 'W'])
    // The browser tells the keyboard a moment after the page has begun
    const kept = new Map(
      ['own keys', 'mod keys', 'camera keys', 'key file', 'key set'].map(
        name => [name, localStorage.getItem(name)] as const
      )
    )
    const isOriginal = controls.originalKeys
    learnLayout([])
    const later = await mission(undefined, kept)
    later.controls.originalKeys = isOriginal
    learnLayout(french)
    assert.deepEqual(['Blast', 'Tornado'].map(later.shown), ['A', 'W'], 'after a reload')
    // The letters of a set lie around the camera
    later.sets.choose('Spells on letters')
    const all = later.ownKeys.list().flatMap(row => [row.key, row.second].filter(Boolean))
    assert.equal(new Set(all).size, all.length, `${all}`)
    assert.deepEqual(
      [later.shown('Forward'), later.shown('Left'), later.shown('Blast')],
      ['Z', 'Q', 'A']
    )
    // After a reload it is still that set, also when the browser tells the keyboard late
    const names = ['own keys', 'mod keys', 'camera keys', 'key set']
    const now = new Map(names.map(name => [name, localStorage.getItem(name)] as const))
    learnLayout([])
    const again = await mission(undefined, now)
    learnLayout(french)
    assert.equal(again.sets.now, 'Spells on letters')
    assert.equal(again.shown('Blast'), 'A')
  } finally {
    learnLayout([])
  }
})

test('on a German keyboard Z is a key of its own', { skip }, async () => {
  const none = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
  const { sets, ownKeys, shown } = await mission()
  const action = (name: string) => ownKeys.list().find(row => row.name === name)!.action
  const give = () => ownKeys.change(action('Blast'), { code: 'KeyY', key: 'z', ...none })
  for (const name of ['Go to marker 1', 'Set marker 1']) ownKeys.clear(action(name))
  assert.ok(!give(), 'nobody knows, so it may be the Y')
  learnLayout(
    [...'abcdefghijklmnopqrstuvwx']
      .map((one): [string, string] => [`Key${one.toUpperCase()}`, one])
      .concat([
        ['KeyZ', 'y'],
        ['KeyY', 'z'],
      ])
  )
  try {
    assert.ok(give())
    assert.equal(shown('Blast'), 'Z')
    // And a letter that stands for another one still does
    assert.equal(
      ownKeys.userOf({ code: 'KeyI', key: 'i', ...none }, 'shaman'),
      'Toggle level statistics'
    )
    const file = firstFile()
    setKeys(file, [34, 30], [])
    setKeys(file, [227], [{ key: 90, flags: 0 }])
    assert.deepEqual(sets.open(writeFile(file))!.left, [])
    assert.equal(shown('Blast'), 'Z')
    // Y answers a question, and nothing else can have it
    assert.deepEqual(sets.choose('Spells on letters'), ['Land Bridge: Y'])
  } finally {
    learnLayout([])
  }
})

test('a key that needs Shift and does not look at it has one meaning', { skip }, async () => {
  const { sets, shown } = await mission()
  const file = firstFile()
  setKeys(file, [15], [{ key: 80, flags: 0x40 | 1 }])
  setKeys(file, [227], [{ key: 82, flags: 1 | 8 }])
  sets.open(writeFile(file))
  assert.deepEqual([shown('Pause'), shown('Blast')], ['P', 'Shift+R'])
})

test('a set comes before the key of a mod, and says so', { skip }, async () => {
  for (const [name, free, letter] of [
    ['W A S D', 'Call to arms', 'B'],
    ['Spells on letters', 'Go to the selected', 'T'],
    ['Spells on letters', 'Full screen', 'F'],
  ] as const) {
    const { sets, controls, ownKeys, shown } = await mission()
    controls.actions!.bind('zoom mod', { label: 'Zoom mod', key: 'F7' })
    ownKeys.clear(ownKeys.list().find(one => one.name === free)!.action)
    const none = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
    assert.ok(
      ownKeys.change('zoom mod', { code: `Key${letter}`, key: letter.toLowerCase(), ...none })
    )
    assert.deepEqual(sets.choose(name), [`Zoom mod: ${letter}`], name)
    assert.equal(shown('Zoom mod'), '')
    assert.equal(sets.now, name)
    const keys = ownKeys.list().flatMap(one => [one.key, one.second].filter(Boolean))
    assert.equal(new Set(keys).size, keys.length, `${keys}`)
  }
  const { sets, shown } = await mission()
  sets.choose('Spells on letters')
  assert.deepEqual(['Scatter people', 'Earthquake', 'Tornado'].map(shown), ['F', 'R', 'T'])
})

test('a saved file has the keys that the player has', { skip }, async () => {
  const none = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
  const Q = { code: 'KeyQ', key: 'q', ...none }
  const file = players()
  setKeys(file, [229], [key('Q')])
  for (const given of [true, false]) {
    const { sets, ownKeys } = await mission()
    assert.deepEqual(sets.open(writeFile(file))!.left, ['Tornado: Q'])
    ownKeys.clear('spell 2')
    if (given) assert.ok(ownKeys.change('spell 9', Q))
    const other = await mission()
    assert.deepEqual(other.sets.open(sets.save())!.left, [], `${given}`)
    assert.deepEqual(
      keysNow(other),
      ownKeys.list().map(one => `${one.name}: ${one.key} ${one.second}`)
    )
  }
})

test('a file can have turning and taking down on the space bar', { skip }, async () => {
  const file = firstFile()
  // So a player has them, whatever else is held
  for (const value of [110, 117]) setKeys(file, [value], [{ key: 32, flags: ANY }])
  const { sets, shown } = await mission()
  assert.deepEqual(sets.open(writeFile(file)), { left: [], wrong: 0 })
  const both = ['Space', 'Space bar']
  assert.deepEqual([shown('Dismantle building'), shown('Rotate building marker')], both)
  assert.deepEqual(readFile(sets.save()), file)
  // After a reload too
  const places = ['own keys', 'mod keys', 'camera keys', 'key set']
  const again = await mission(
    undefined,
    new Map(places.map(one => [one, localStorage.getItem(one)]))
  )
  assert.deepEqual([again.shown('Dismantle building'), again.shown('Rotate building marker')], both)
})

test('a file can have an action with its moment on the key of anything', { skip }, async () => {
  const file = firstFile()
  // Pause, turning, and letting go of one on P. Blast and taking down on T
  const on = (letter: string, ...values: number[]) =>
    values.forEach(value => setKeys(file, [value], [{ key: letter.charCodeAt(0), flags: 0 }]))
  on('P', 15, 117, 256)
  on('T', 227, 110)
  const { sets, shown } = await mission()
  assert.deepEqual(sets.open(writeFile(file)), { left: [], wrong: 0 })
  const names = ['Pause', 'Rotate building marker', 'Deselect one', 'Blast', 'Dismantle building']
  assert.deepEqual(names.map(shown), ['P', 'P', 'P', 'T', 'T'])
  assert.deepEqual(readFile(sets.save()), file)
  // Of two without one only the first would ever work, in 1.5 too
  on('T', 228)
  assert.deepEqual(sets.open(writeFile(file))!.left, ['Lightning: T'])
})

/** Keys of a file, pressed in a mission with two people chosen. */
async function playing(change: (file: ReturnType<typeof firstFile>) => void) {
  const all = await mission()
  const { game, page, tick, sets } = all
  const file = firstFile()
  change(file)
  const { left } = sets.open(writeFile(file))!
  const people = []
  for (let at = game.player.people; at;) {
    const one = game.view('person', at)
    people.push(one)
    at = one.next_in_list
  }
  for (const one of people.filter(({ model }) => model === 2).slice(0, 2)) {
    game.order(0x2a, 0, one.id)
    tick(9)
  }
  const done: number[] = []
  game.hooks.add('process_cmd', { before: ({ args }) => void done.push(args[0]!) })
  const fire = (type: string, code: string, more = {}) => {
    page.fire(type, { code, key: code.at(-1)!.toLowerCase(), ...more })
    tick(9)
  }
  return { ...all, left, done, fire, chosen: () => game.player.selected_count }
}

test('beside something else one is let go when the key comes up, as in 1.5', { skip }, async () => {
  const { left, done, fire, chosen } = await playing(file => {
    for (const value of [15, 256]) setKeys(file, [value], [{ key: 80, flags: 0 }])
  })
  assert.deepEqual([left, chosen()], [[], 2])
  fire('keydown', 'KeyP')
  assert.deepEqual([done, chosen()], [[15], 2])
  fire('keyup', 'KeyP')
  fire('keydown', 'KeyP')
  assert.deepEqual([done, chosen()], [[15, 15], 1])
})

/** These actions on P, in this order. */
const put = (file: ReturnType<typeof firstFile>, ...order: number[]) => {
  for (const value of order) setKeys(file, [value], [{ key: 80, flags: 0 }])
  const list = file.ControlTable.Actions.value80!
  list.sort((a, b) => order.indexOf(a.Value) - order.indexOf(b.Value))
}
test('the first one that fits has the key, in the order of the file', { skip }, async () => {
  for (const [order, left, now] of [
    [[15, 117], ['Rotate building marker: P'], 15],
    [[117, 15], [], 123],
  ] as const) {
    const all = await playing(file => put(file, ...order))
    assert.deepEqual(all.left, left)
    all.game.globals.pointer_tool = 7
    all.fire('keydown', 'KeyP')
    assert.deepEqual(all.done, [now])
  }
})

test('a key of the camera, a third key and a click can have an action too', { skip }, async () => {
  const { left, game, fire, chosen, page, tick, shown } = await playing(file => {
    setKeys(file, [1], [{ key: 87, flags: ANY }])
    // The Shaman on W beside the camera, on three other keys, and on the middle button with Ctrl
    setKeys(
      file,
      [247],
      [87, 74, 120, 121, 258].map(one => ({ key: one, flags: one === 258 ? 2 : 0 }))
    )
  })
  assert.deepEqual(left, [])
  assert.equal(shown('Select Shaman'), 'J or W')
  const alone = () =>
    chosen() === 1 && game.view('person', game.player.shaman).selection_flags & 0x80
  const none = () => {
    game.order(0x1e, 0, 0)
    tick(12)
    assert.equal(chosen(), 0)
  }
  none()
  const { camera_x: x, camera_y: y } = game.player
  page.fire('keydown', { code: 'KeyW', key: 'w' })
  for (let i = 0; i < 12; i++) tick()
  page.fire('keyup', { code: 'KeyW', key: 'w' })
  tick(20)
  assert.ok(alone())
  assert.ok(Math.hypot(game.player.camera_x - x, game.player.camera_y - y) > 200, 'and it moves')
  for (const code of ['F10', 'F9', 'KeyJ']) {
    none()
    fire('keydown', code, { key: code })
    fire('keyup', code, { key: code })
    assert.ok(alone(), code)
  }
  none()
  // On the land, not on the control panel
  const ctrl = { ctrlKey: true, shiftKey: false, altKey: false, metaKey: false }
  fire('pointermove', 'none', { clientX: 400, clientY: 200 })
  fire('mousedown', 'middle', { button: 1, ...ctrl })
  fire('mouseup', 'middle', { button: 1, ...ctrl })
  assert.ok(alone(), 'the button')
})

const event = (code: string, types = code.at(-1)!.toLowerCase(), more = {}) => ({
  code,
  key: types,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...more,
})
const PLACES = ['own keys', 'mod keys', 'camera keys', 'key set', 'key file']
const keptNow = () => new Map(PLACES.map(one => [one, localStorage.getItem(one)]))

test('a reload changes nothing in a file, whatever shares a key', { skip }, async () => {
  const file = firstFile()
  for (const value of [110, 117]) setKeys(file, [value], [{ key: 32, flags: ANY }])
  setKeys(file, [247], [{ key: 32, flags: 2 }])
  setKeys(file, [256], [{ key: 75, flags: 0 }])
  const one = await mission()
  assert.deepEqual(one.sets.open(writeFile(file))!.left, [])
  const before = [one.ownKeys.list(), one.sets.save()]
  const two = await mission(undefined, keptNow())
  two.controls.originalKeys = true
  assert.deepEqual([two.ownKeys.list(), two.sets.save()], before)
  assert.equal(two.ownKeys.press(event('Space', ' ', { ctrlKey: true })), 'shaman')
  assert.equal(two.ownKeys.press(event('KeyK')), 'team chat')
})

test('a key of the camera is not that of the number pad for the rest', { skip }, async () => {
  const { left, done, fire, shown } = await playing(file => {
    setKeys(file, [1], [{ key: 87, flags: ANY }])
    setKeys(file, [15], [{ key: 104, flags: 0 }])
  })
  assert.deepEqual([left, shown('Pause')], [[], 'Numpad8'])
  fire('keydown', 'KeyW')
  fire('keyup', 'KeyW')
  assert.deepEqual(done, [])
  fire('keydown', 'Numpad8', { key: '8' })
  assert.deepEqual(done, [15])
})

test('what a file takes off a key or a button is gone there', { skip }, async () => {
  const { ownKeys, done, fire } = await playing(file => {
    // The alarm is on J now, and a right click lets nobody go
    const { Actions } = file.ControlTable
    const alarm = Actions.value32!.find(({ Value }) => Value === 81)!
    Actions.value32 = Actions.value32!.filter(one => one !== alarm)
    Actions.value74!.push({ ...alarm, KeyValue: 74 })
    Actions.value257 = Actions.value257!.filter(({ Value }) => Value !== 125)
  })
  fire('keydown', 'Space', { key: ' ' })
  assert.deepEqual(done, [])
  fire('keydown', 'KeyJ')
  assert.deepEqual(done, [89])
  assert.equal(ownKeys.click(2, 0, false), '')
  assert.equal(ownKeys.click(0, 0, false), undefined, 'the left one is as it was')
})

test('Reset and a set leave the file behind', { skip }, async () => {
  for (const leaves of ['reset', 'set']) {
    const { ownKeys, sets } = await playing(file => {
      setKeys(file, [247], [{ key: 258, flags: 2 }])
    })
    assert.equal(ownKeys.click(1, 2, true), 'shaman')
    if (leaves === 'reset') ownKeys.reset()
    else sets.choose('W A S D')
    assert.equal(ownKeys.click(1, 2, true), undefined)
  }
})

test('the page and the file agree after a change', { skip }, async () => {
  const { ownKeys, shown } = await playing(file => {
    setKeys(file, [1], [{ key: 87, flags: ANY }])
    setKeys(
      file,
      [247],
      [74, 120, 121].map(one => ({ key: one, flags: 0 }))
    )
  })
  // W is free as soon as the camera has another key
  const rowOf = (name: string) => ownKeys.list().find(one => one.name === name)!.action
  assert.ok(ownKeys.change('move forward', event('F6', 'F6')))
  assert.ok(ownKeys.change(rowOf('Pause'), event('KeyW')))
  assert.equal(ownKeys.press(event('KeyW')) ?? 'row 15', 'row 15')
  // A beacon is on I whatever is held, and scatter only with Ctrl
  assert.ok(ownKeys.change(rowOf('Scatter people'), event('KeyI', 'i', { ctrlKey: true })))
  assert.notEqual(ownKeys.press(event('KeyI', 'i', { ctrlKey: true })), 'beacon')
  // Without a key it has none, also not the third one that the page does not show
  assert.equal(ownKeys.press(event('F10', 'F10')), 'shaman')
  ownKeys.clear('shaman')
  ownKeys.clear('shaman', true)
  assert.equal(shown('Select Shaman'), '')
  for (const code of ['KeyJ', 'F9', 'F10'])
    assert.notEqual(ownKeys.press(event(code, code)), 'shaman', code)
})

test(
  '+ and - lie elsewhere on other keyboards, and are on the number pad too',
  { skip },
  async () => {
    const { ownKeys, left } = await playing(() => {})
    assert.deepEqual(left, [])
    // The engine has the same there, so it is for the engine
    for (const [code, types] of [
      ['Equal', '='],
      ['BracketRight', '+'],
      ['Slash', '-'],
      ['NumpadAdd', '+'],
      ['NumpadSubtract', '-'],
    ] as const)
      assert.equal(ownKeys.press(event(code, types)), undefined, `${code} ${types}`)
    // And what the player puts there works
    const pause = ownKeys.list().find(({ name }) => name === 'Pause')!.action
    const zoom = ownKeys.list().find(({ name }) => name === 'Zoom view in')!.action
    ownKeys.clear(zoom)
    assert.ok(ownKeys.change(pause, event('BracketRight', '+')))
    assert.equal(ownKeys.press(event('BracketRight', '+')) ?? 'row 15', 'row 15')
    // Something of its own on the number pad comes first there
    const other = await playing(file => setKeys(file, [247], [{ key: 107, flags: 0 }]))
    assert.equal(other.ownKeys.press(event('NumpadAdd', '+')), 'shaman')
    assert.equal(other.ownKeys.press(event('BracketRight', '+')), undefined)
  }
)

test('a button that went down for the engine comes up there', { skip }, async () => {
  const { game, fire } = await playing(file => {
    const { Actions } = file.ControlTable
    for (const value of [120, 121]) {
      const order = Actions.value256!.find(({ Value }) => Value === value)!
      Actions.value256 = Actions.value256!.filter(one => one !== order)
      Actions.value257!.push({ ...order, KeyValue: 257 })
    }
  })
  const held = game.engine.address('keys_held') + 0xf0
  const at = { clientX: 400, clientY: 200, shiftKey: false, ctrlKey: false, altKey: false }
  fire('pointermove', 'none', at)
  fire('mousedown', 'left', { ...at, button: 0 })
  assert.equal(game.engine.bytes[held], 1)
  fire('mouseup', 'left', { ...at, button: 0 })
  assert.equal(game.engine.bytes[held], 0)
})

test('a second key without a first one can be taken away', { skip }, async () => {
  const { ownKeys } = await mission()
  const row = () => ownKeys.list().find(({ name }) => name === 'Pause')!
  const { action } = row()
  assert.ok(ownKeys.change(action, event('F6', 'F6'), true))
  ownKeys.clear(action)
  assert.deepEqual([row().key, row().second], ['', 'F6'])
  ownKeys.clear(action, true)
  assert.deepEqual([row().key, row().second], ['', ''])
})

test('a key that only the file has stays beside a new one', { skip }, async () => {
  const { ownKeys, shown } = await playing(file => {
    setKeys(file, [1], [{ key: 87, flags: ANY }])
    setKeys(file, [15], [{ key: 104, flags: 0 }])
  })
  const { action } = ownKeys.list().find(({ name }) => name === 'Pause')!
  assert.ok(ownKeys.change(action, event('F6', 'F6'), true))
  assert.equal(shown('Pause'), 'Numpad8 or F6')
  ownKeys.clear(action)
  assert.deepEqual(ownKeys.press(event('Numpad8', '8')) === 'row 15', false)
})

test('a key that never came up does nothing more later', { skip }, async () => {
  const { page, tick, game, fire, chosen, controls } = await playing(file => {
    for (const value of [117, 256]) setKeys(file, [value], [{ key: 74, flags: 0 }])
  })
  game.globals.pointer_tool = 7
  page.fire('keydown', event('KeyJ'))
  tick(3)
  controls.ownKeys.forget()
  page.fire('keyup', event('KeyJ'))
  tick(3)
  game.globals.pointer_tool = 12
  fire('keydown', 'KeyJ')
  fire('keyup', 'KeyJ')
  assert.equal(chosen(), 1)
})

test('a question and a box keep their keys', { skip }, async () => {
  const { left, game, controls, fire, done } = await playing(file => {
    setKeys(file, [21, 191], [])
    setKeys(file, [15], [{ key: 13, flags: 0 }])
  })
  assert.deepEqual(left, [])
  fire('keydown', 'Enter', { key: 'Enter' })
  assert.deepEqual(done.splice(0), [15])
  fire('keydown', 'Enter', { key: 'Enter' })
  done.length = 0
  game.globals.message_box_state = 2
  for (const code of ['Enter', 'NumpadEnter'])
    assert.equal(controls.ownKeys.press(event(code, 'Enter')), undefined)
  fire('keydown', 'Enter', { key: 'Enter' })
  assert.ok(!done.includes(15))
})

test('a key that works whatever is held leaves the others theirs', () => {
  const actions = new OwnActions()
  for (const name of ['one', 'two', 'three']) actions.bind(name, { label: name, key: '' })
  const keys = new Map([
    ['one', 'Any+Q'],
    ['two', 'Ctrl+Q'],
    ['three', 'Q'],
  ])
  assert.deepEqual(
    actions.set(keys, () => 'none'),
    ['three']
  )
  const press = (more = {}) =>
    actions.press({
      code: 'KeyQ',
      key: 'q',
      shiftKey: false,
      ctrlKey: false,
      altKey: false,
      metaKey: false,
      ...more,
    })
  assert.deepEqual(
    [press(), press({ altKey: true }), press({ shiftKey: true }), press({ ctrlKey: true })],
    ['one', 'one', 'one', 'two']
  )
  assert.equal(actions.keys()[0]!.key, 'Q')
})
