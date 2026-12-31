// Keys for spells, buildings and the Shaman, with the real engine. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Controls } from '../app/parts.ts'
import { isBuilt, isPacked } from '../bridge/built.ts'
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
  const { page, controls } = connect(game)
  // The keys are read there, before a mission
  game.engine.call('set_up_menus')
  const { globals, player, state } = game
  // He knows both buildings and both spells, and has shots
  const profile = game.view(
    'tribe_profile',
    state.profiles + globals.player_tribe * game.sizeOf('tribe_profile')
  )
  profile.buildings |= (1 << HUT) | (1 << TOWER)
  for (const spell of [LIGHTNING, FIRESTORM])
    game.engine.call('set_spell_stock', globals.player_tribe, spell, 2)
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
  return { game, page, controls, globals, player, tick, tap, turnTo, drop }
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
})

test('the first keys of spells are not free for a mod', { skip }, async () => {
  const { controls } = await mission()
  controls.actions!.bind('mine', { label: 'Mine', key: '7' })
  assert.equal(nameOf(controls, 'Mine').key, '')
})

test('all spells and buildings have a name of their own', { skip }, async () => {
  const { controls } = await mission()
  const names = controls.ownKeys.list().map(({ name }) => name)
  assert.equal(new Set(names).size, names.length)
  assert.ok(names.every(Boolean))
  assert.equal(
    controls.ownKeys.list().filter(({ group }) => group === 'Keys for buildings').length,
    9
  )
  assert.equal(
    controls.ownKeys.list().filter(({ group }) => group === 'Keys for spells').length,
    20
  )
})
