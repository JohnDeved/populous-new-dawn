// Keys for spells, buildings and the Shaman, with the real engine. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Controls } from '../app/parts.ts'
import { OwnActions } from '../app/controls/actions.ts'
import { Recorder } from '../app/developer/record.ts'
import { checksum, Playback, setUp } from '../app/developer/recording.ts'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { TUTORIAL } from '../bridge/situation.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
/** `pointer_tool`: nothing, a building, somebody selected, a spell. */
const [NOTHING, BUILDING, SELECTED, SPELL] = [0, 7, 12, 13]
const [LIGHTNING, FIRESTORM, HUT, TOWER] = [3, 8, 1, 4]
/** Order to nobody: all are let go. */
const DESELECT = 0x1e
/** Scan codes: the pages of the panel. */
const [BUILDINGS, SPELLS, FOLLOWERS] = [0xd2, 0xc7, 0xc9]
const NONE = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }

const nameOf = (controls: Controls, name: string) =>
  controls.ownKeys.list().find(one => one.name === name)!
function give(controls: Controls, name: string, code: string, more = {}): boolean {
  const key = code.at(-1)!.toLowerCase()
  const event = { code, key, ...NONE, ...more } as KeyboardEvent
  return controls.ownKeys.change(nameOf(controls, name).action, event)
}

async function mission() {
  const game = await begin()
  const { globals, player, state } = game
  // He knows both buildings and both spells, and has shots
  const profile = game.view(
    'tribe_profile',
    state.profiles + globals.player_tribe * game.sizeOf('tribe_profile')
  )
  profile.buildings |= (1 << HUT) | (1 << TOWER)
  for (const spell of [LIGHTNING, FIRESTORM])
    game.engine.call('set_spell_stock', globals.player_tribe, spell, 2)
  // The keys are read there, before a mission
  game.engine.call('set_up_menus')
  const start = game.engine.bytes.slice()
  const { page, controls } = connect(game)
  game.engine.call('set_up_menus')
  let ticks = 0
  const tick = () => {
    controls.move(0.025)
    controls.aim()
    game.tick({ turn: ticks++ % 3 === 0, controls: () => controls.deliver() })
  }
  const tap = (code: string, more = {}) => {
    const key = code.at(-1)!.toLowerCase()
    page.fire('keydown', { code, key, ...more })
    tick()
    page.fire('keyup', { code, key, ...more })
    for (let i = 0; i < 6; i++) tick()
  }
  /** Another page of the panel. */
  const turnTo = (code: number) => {
    game.key(code, true)
    tick()
    game.key(code, false)
    for (let i = 0; i < 30; i++) tick()
  }
  /** Nothing is in hand, and nobody is selected. */
  const drop = () => {
    game.engine.call('cancel_pointer_tool')
    game.engine.call('clear_pointer_tool')
    game.order(DESELECT, 0, 0)
    for (let i = 0; i < 9; i++) tick()
  }
  return { game, start, page, controls, globals, player, tick, tap, turnTo, drop }
}

test('keys take what the panel shows, whatever page of it is open', { skip }, async () => {
  const { controls, globals, player, tap, turnTo, drop, game } = await mission()
  assert.ok(give(controls, 'Hut', 'KeyJ'))
  assert.ok(give(controls, 'Guard Tower', 'KeyK', { ctrlKey: true }))
  assert.ok(give(controls, 'Lightning', 'KeyO'))
  assert.ok(give(controls, 'Select Shaman', 'KeyU'))
  const entry = () => {
    const { data } = game.engine
    const menu = game.engine.address('build_menu_models')
    return data.getUint16(menu + 18 * (globals.preview_menu_entry & 0xff), true)
  }
  for (const page of [BUILDINGS, SPELLS, FOLLOWERS]) {
    turnTo(page)
    drop()
    assert.equal(globals.pointer_tool, NOTHING)
    tap('KeyJ')
    assert.deepEqual([globals.pointer_tool, entry()], [BUILDING, HUT])
    tap('KeyK', { ctrlKey: true })
    assert.deepEqual([globals.pointer_tool, entry()], [BUILDING, TOWER])
    tap('KeyO')
    assert.deepEqual([globals.pointer_tool, globals.selected_spell], [SPELL, LIGHTNING])
    // From the start, and also with Shift
    for (const more of [{}, { shiftKey: true }]) {
      drop()
      tap('Digit7', more)
      assert.deepEqual([globals.pointer_tool, globals.selected_spell], [SPELL, FIRESTORM])
    }
    drop()
    tap('KeyU')
    assert.equal(player.selected_count, 1)
    assert.ok(game.view('person', player.shaman).selection_flags & 0x80)
    assert.equal(globals.pointer_tool, SELECTED)
    drop()
  }
})

const seen = ({ globals, player }: Game) => [
  globals.pointer_tool,
  globals.selected_spell,
  globals.preview_menu_entry,
  player.selected_count,
]
test('a recording plays these keys again', { skip }, async () => {
  for (const code of ['Digit7', 'KeyO', 'KeyJ', 'KeyU']) {
    const { game, start, controls, tap, globals } = await mission()
    assert.ok(give(controls, 'Hut', 'KeyJ'))
    assert.ok(give(controls, 'Lightning', 'KeyO'))
    assert.ok(give(controls, 'Select Shaman', 'KeyU'))
    const recorder = new Recorder(game, false)
    recorder.start()
    tap('PageUp')
    tap(code)
    assert.notEqual(globals.pointer_tool, NOTHING, code)
    const recording = recorder.result!
    const again = new Game(readProgram())
    again.restore([{ address: 0, content: start }])
    setUp(again, recording)
    const playback = new Playback(again, recording)
    while (playback.step());
    assert.deepEqual(seen(again), seen(game), code)
    assert.equal(checksum(again), checksum(game), code)
  }
})

test('a page that the game keeps shut gives nothing', { skip }, async () => {
  const { game, controls, globals, tap, drop, player } = await mission()
  assert.ok(give(controls, 'Hut', 'KeyJ'))
  const pages = game.list('buttons', 'button').filter(({ id }) => id === 38 || id === 39)
  assert.equal(pages.length, 2)
  // Only the script of the tutorial shuts them. In a mission the engine opens them again
  globals.load_level_flags |= TUTORIAL
  for (const page of pages) page.enabled = 0
  drop()
  tap('KeyJ')
  tap('Digit7')
  assert.equal(globals.pointer_tool, NOTHING)
  for (const page of pages) page.enabled = 1
  tap('KeyJ')
  assert.equal(globals.pointer_tool, BUILDING)
  // A script protects his people, and he has no Braves
  drop()
  const braves = player.people_by_model + 4
  const count = game.engine.data.getUint16(braves, true)
  player.flags |= 0x200000
  game.engine.data.setUint16(braves, 0, true)
  tap('KeyJ')
  assert.equal(globals.pointer_tool, NOTHING)
  game.engine.data.setUint16(braves, count, true)
})

test('a key does nothing for what the player cannot have', { skip }, async () => {
  const { controls, globals, tap, game } = await mission()
  assert.ok(give(controls, 'Volcano', 'KeyJ'))
  assert.ok(give(controls, 'Balloon Hut', 'KeyK'))
  tap('KeyJ')
  tap('KeyK')
  assert.equal(globals.pointer_tool, NOTHING)
  game.engine.call('set_spell_stock', globals.player_tribe, LIGHTNING, 0)
  assert.ok(give(controls, 'Lightning', 'KeyO'))
  tap('KeyO')
  assert.equal(globals.pointer_tool, NOTHING)
  game.engine.call('set_spell_stock', globals.player_tribe, LIGHTNING, 1)
  tap('KeyO')
  assert.equal(globals.pointer_tool, SPELL)
})

test('every key can be taken away, and is free then', { skip }, async () => {
  const { controls, globals, tap } = await mission()
  const { ownKeys } = controls
  const shown = (name: string) => nameOf(controls, name).key
  // B is Call To Arms at first
  assert.ok(!give(controls, 'Hut', 'KeyB'))
  ownKeys.clear(nameOf(controls, 'Call to arms').action)
  assert.equal(shown('Call to arms'), '')
  assert.ok(give(controls, 'Hut', 'KeyB'))
  tap('KeyB')
  assert.equal(globals.pointer_tool, BUILDING)
  assert.ok(!give(controls, 'Call to arms', 'KeyB'), 'it belongs to the hut now')

  ownKeys.clear('spell 8')
  assert.equal(shown('Firestorm'), '')
  assert.ok(give(controls, 'Pause', 'Digit7'))
  // Who gives his key away to one that has none has none himself
  ownKeys.clear(nameOf(controls, 'Pause').action)
  assert.ok(give(controls, 'Pause', 'KeyM'))
  assert.deepEqual([shown('Pause'), shown('Chat message')], ['M', ''])
  ownKeys.reset()
  assert.deepEqual(['Call to arms', 'Hut', 'Firestorm', 'Pause', 'Chat message'].map(shown), [
    'B',
    '',
    '7',
    'P',
    'M',
  ])
})

test('a key that moves the camera again leaves its spell', { skip }, async () => {
  const { controls } = await mission()
  controls.originalKeys = true
  assert.ok(give(controls, 'Lightning', 'KeyW'))
  assert.ok(give(controls, 'Firestorm', 'KeyE'))
  controls.originalKeys = false
  assert.equal(nameOf(controls, 'Lightning').key, '')
  assert.equal(nameOf(controls, 'Firestorm').key, '7')
  controls.originalKeys = true
  assert.equal(nameOf(controls, 'Lightning').key, 'W')
})

test('a key with Shift works, also for a building', { skip }, async () => {
  const { controls, globals, page, tick, tap } = await mission()
  assert.ok(give(controls, 'Hut', 'KeyO', { shiftKey: true }))
  tap('KeyO')
  assert.equal(globals.pointer_tool, NOTHING)
  page.fire('keydown', { code: 'ShiftLeft', key: 'Shift', shiftKey: true })
  tick()
  tap('KeyO', { shiftKey: true })
  page.fire('keyup', { code: 'ShiftLeft', key: 'Shift' })
  assert.equal(globals.pointer_tool, BUILDING)
})

test('two spells never have the same key after a reload', () => {
  const kept: Record<string, string> = {
    'mod keys': JSON.stringify({ firestorm: 'W', lightning: '7' }),
  }
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const localStorage = {
    getItem: (name: string) => kept[name] ?? null,
    setItem: (name: string, value: string) => void (kept[name] = value),
    removeItem: (name: string) => void delete kept[name],
  }
  Object.defineProperty(globalThis, 'localStorage', { value: localStorage, configurable: true })
  try {
    const actions = new OwnActions()
    // W moves the camera, and no text is there yet
    let moves = true
    actions.isTaken = key => moves && key === 'W'
    actions.bind('lightning', { label: '', key: '' })
    actions.bind('firestorm', { label: '', key: '7' })
    const keys = () => actions.keys().map(({ key }) => key)
    assert.deepEqual(keys(), ['7', ''])
    actions.gameHasOtherKeys()
    assert.deepEqual(keys(), ['7', ''])
    moves = false
    actions.gameHasOtherKeys()
    assert.deepEqual(keys(), ['7', 'W'])
    actions.reset()
    assert.deepEqual(keys(), ['', '7'])
    // A new action that comes before it does not take the key that the player has chosen
    kept['mod keys'] = JSON.stringify({ blast: 'U' })
    const later = new OwnActions()
    later.bind('deselect one', { label: '', key: 'U' })
    later.bind('blast', { label: '', key: '' })
    const both = () => later.keys().map(({ key }) => key)
    assert.deepEqual(both(), ['', 'U'])
    later.gameHasOtherKeys()
    assert.deepEqual(both(), ['', 'U'])
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before)
  }
})

test('Command is Ctrl here too', { skip }, async () => {
  const { controls } = await mission()
  assert.ok(give(controls, 'Hut', 'KeyB', { metaKey: true }))
  assert.equal(nameOf(controls, 'Hut').key, 'Ctrl+B')
})

test('the first keys of our own actions are not free for a mod', { skip }, async () => {
  const { controls } = await mission()
  for (const key of ['7', 'T', 'F', 'U', 'K']) {
    controls.actions!.bind('mine', { label: 'Mine', key })
    assert.equal(nameOf(controls, 'Mine').key, '', key)
  }
})

// Nine buildings, and dismantling and turning one
test('all spells and buildings have a name of their own', { skip }, async () => {
  const { controls } = await mission()
  const names = controls.ownKeys.list().map(({ name }) => name)
  assert.equal(new Set(names).size, names.length)
  assert.ok(names.every(Boolean))
  assert.equal(
    controls.ownKeys.list().filter(({ group }) => group === 'Keys for buildings').length,
    11
  )
  assert.equal(
    controls.ownKeys.list().filter(({ group }) => group === 'Keys for spells').length,
    20
  )
})
