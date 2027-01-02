// What the engine hears of the settings, and what the settings hear of the engine.
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import type { Game } from '../bridge/game.ts'
import {
  AUTOCAST,
  DEMO_SHOWS,
  FINE_LAND,
  GOOD_SOUND,
  IMPROVED,
  LETS_GO,
  MENUS,
  NETWORK,
  NO_FOOTSTEPS,
  NO_HINTS,
  PLAYING,
  SKY,
} from '../bridge/situation.ts'
import type { Controls, Sound } from './parts.ts'
import { addSettings, takeOver } from './own-settings.ts'
import { createSettings } from './settings.ts'

const TUTORIAL_SEEN = 0x400000

let kept: Map<string, string>
beforeEach(() => {
  kept = new Map()
  Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (name: string) => kept.get(name) ?? null,
      setItem: (name: string, value: string) => void kept.set(name, value),
      removeItem: (name: string) => void kept.delete(name),
    },
  })
  Object.assign(globalThis, { matchMedia: () => ({ matches: false }), document: {} })
})

/** A page whose program has not started yet. */
function open(steady = false) {
  const globals = {
    level_flags: 1,
    level_flags_2: 0,
    session_flags: 0,
    session_flags_2: 0,
    sound_on: 0,
    sound_volume: 1,
    music_mode: 0,
    music_volume: 1,
    extra_turns: 0,
    interface_state: PLAYING,
    demo_flags: 0,
  }
  const [calls, orders]: [string[], number[]] = [[], []]
  let start: () => void
  const game = {
    globals,
    hooks: { add: (_: string, { after }: { after(): void }) => (start = after) },
    engine: { call: (name: string) => void calls.push(name) },
    order: (_: number, by: number) => void orders.push(by),
  }
  const settings = createSettings()
  takeOver(settings)
  const controls = {} as Controls
  const part = addSettings({
    game: game as unknown as Game,
    settings,
    controls,
    sound: {} as Sound,
    size() {},
    shape() {},
    widen() {},
    measure() {},
    steady,
  })
  const tick = (turn = true) => part.tick!({ turn, seconds: 0 } as never)
  return { settings, globals, controls, calls, orders, part, tick, start: () => start() }
}

test('the engine gets the settings when the program starts, and not before', () => {
  const { settings, globals, start, tick } = open()
  settings.set('sound volume', 50)
  tick()
  assert.deepEqual([globals.level_flags, globals.sound_volume], [1, 1])
  start()
  assert.equal(globals.level_flags, 1 | AUTOCAST | GOOD_SOUND)
  assert.equal(globals.level_flags_2, SKY | FINE_LAND)
  assert.deepEqual([globals.sound_on, globals.sound_volume], [1, 50])
  settings.set('stay selected', false)
  settings.set('footprints', false)
  assert.equal(globals.level_flags, 1 | AUTOCAST | GOOD_SOUND | LETS_GO)
  assert.equal(globals.level_flags_2, SKY | NO_FOOTSTEPS | FINE_LAND)
})

test('a key of the original changes a setting too', () => {
  const { settings, globals, start, tick } = open()
  start()
  globals.level_flags |= LETS_GO | TUTORIAL_SEEN
  tick()
  assert.equal(settings.get('stay selected'), false)
  // New Game does not ask again
  assert.equal(open().settings.get('tutorial seen'), true)
})

test('a new level does not forget the settings', () => {
  const { settings, globals, start, part, tick } = open()
  start()
  settings.set('hints', false)
  assert.equal(globals.session_flags_2, NO_HINTS | IMPROVED)
  globals.session_flags_2 = 0
  part.mission!()
  tick()
  assert.equal(globals.session_flags_2, NO_HINTS | IMPROVED)
  assert.equal(settings.get('hints'), false)
})

test('the start of the tutorial is remembered, and other missions keep it', () => {
  const { globals, start, part } = open()
  start()
  part.mission!()
  assert.equal(globals.level_flags & TUTORIAL_SEEN, 0)
  globals.level_flags |= TUTORIAL_SEEN
  part.mission!()
  assert.equal(globals.level_flags & TUTORIAL_SEEN, TUTORIAL_SEEN)
  const again = open()
  again.start()
  assert.equal(again.globals.level_flags & TUTORIAL_SEEN, TUTORIAL_SEEN)
})

test('sounds stop and the music begins at once', () => {
  const { settings, calls, start } = open()
  start()
  assert.deepEqual(calls, [])
  settings.set('sound on', false)
  settings.set('music on', false)
  settings.set('music on', true)
  assert.deepEqual(calls, ['stop_sounds_at_once', 'stop_music', 'start_level_music'])
})

test('each mission begins at the speed of the settings, and a key changes it for one', () => {
  const { settings, globals, orders, start, part, tick } = open()
  const ticks = () => {
    for (let i = 0; i < 6; i++) tick()
  }
  start()
  settings.set('game speed', 3)
  part.mission!()
  tick(false)
  assert.deepEqual(orders, [])
  tick()
  tick()
  assert.deepEqual(orders, [2])
  globals.extra_turns = 2
  ticks()
  globals.extra_turns = 3
  ticks()
  assert.deepEqual([settings.get('game speed'), ...orders], [3, 2])
  globals.extra_turns = 0
  part.mission!()
  tick()
  assert.deepEqual(orders, [2, 2])
})

test('the Rolling Demo keeps its speed', () => {
  const { settings, globals, orders, start, part, tick } = open()
  start()
  settings.set('game speed', 3)
  globals.demo_flags = DEMO_SHOWS
  part.mission!()
  tick()
  assert.deepEqual(orders, [])
})

test('a match has its own gameplay and speed, and gives the player his back', () => {
  const { settings, globals, orders, start, part, tick } = open()
  const reasons = () => settings.all.filter(({ missing }) => missing?.()?.includes('match')).length
  start()
  settings.set('improved', false)
  settings.set('game speed', 3)
  globals.session_flags = NETWORK
  globals.session_flags_2 |= IMPROVED
  part.mission!()
  tick()
  tick()
  assert.deepEqual([globals.session_flags_2, settings.get('improved')], [IMPROVED, false])
  assert.deepEqual([orders, reasons()], [[], 2])
  // The others stay the player's
  settings.set('hints', false)
  assert.equal(globals.session_flags_2, NO_HINTS | IMPROVED)
  // As the end of a match leaves it, on the way to the menus
  globals.session_flags = 0
  globals.session_flags_2 = NO_HINTS
  globals.interface_state = MENUS
  tick()
  globals.interface_state = PLAYING
  part.mission!()
  tick()
  assert.deepEqual([globals.session_flags_2, settings.get('improved')], [NO_HINTS, false])
  assert.deepEqual([orders, reasons()], [[2], 0])
})

test('the speed test keeps the speed of the game', () => {
  const { settings, orders, start, part, tick } = open(true)
  start()
  settings.set('game speed', 5)
  part.mission!()
  tick()
  assert.deepEqual(orders, [])
})

test('players keep what they had before', () => {
  const old = { level_flags: LETS_GO | TUTORIAL_SEEN, level_flags_2: NO_FOOTSTEPS }
  kept.set('options', JSON.stringify({ ...old, sound_on: 0, music_volume: 9, size: 1, sharp: 1 }))
  kept.set('original keys', 'yes')
  kept.set('performance', 'true')
  const { settings, controls } = open()
  const names = ['stay selected', 'autocast', 'tutorial seen', 'sky', 'footprints', 'sound on']
  assert.deepEqual(names.map(settings.get), [false, false, true, false, false, false])
  assert.deepEqual([settings.get('music volume'), settings.get('sound volume')], [9, 127])
  assert.deepEqual([settings.get('smooth edges'), settings.get('world seen')], ['off', 1.25])
  assert.equal(controls.originalKeys, true)
  assert.equal(settings.get('performance'), true)
  assert.deepEqual([...kept.keys()], ['settings'])
})

test('original gameplay is without the repairs, and so is what has to be the same for everybody', () => {
  const { settings, globals, start } = open()
  start()
  assert.equal(globals.session_flags_2, IMPROVED)
  settings.set('improved', false)
  assert.equal(globals.session_flags_2, 0)
  const steady = open(true)
  steady.start()
  assert.equal(steady.globals.session_flags_2, 0)
})

test('the double click is on at first, and stays off once it is switched off', () => {
  const { settings, controls } = open()
  assert.equal(controls.doubleClick, true)
  settings.set('double click', false)
  assert.equal(controls.doubleClick, false)
  assert.equal(open().controls.doubleClick, false)
  assert.equal(controls.wheelZooms, true)
  settings.set('wheel zoom', false)
  assert.equal(open().controls.wheelZooms, false)
  assert.equal(controls.wheelMoves, false)
  settings.set('wheel moves', true)
  assert.equal(open().controls.wheelMoves, true)
})
