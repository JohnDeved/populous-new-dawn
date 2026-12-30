import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../../bridge/game.ts'
import { MENUS } from '../../bridge/situation.ts'
import { Music } from './music.ts'

/** Music in a mission, and the drones and drums that it starts. */
function mission() {
  const globals = {
    combat_mood: 0,
    music_mode: 1,
    interface_state: 2,
    interface_state_3: 3,
    draw_mode: 0,
    world_view_step: 0,
  }
  const asks: Record<string, () => void> = {}
  const events = { on: (name: string, listener: () => void) => void (asks[name] = listener) }
  const started: (number | undefined)[][] = []
  const player = {
    start: (...what: (number | undefined)[]) => void started.push(what),
    fade() {},
    pause() {},
    resume() {},
  }
  const music = new Music({ globals, events } as unknown as Game, player, () => 0)
  return { globals, asks, started, music }
}

test('drums follow the mood, and calm down over a march after a fight', () => {
  const { globals, music } = mission()
  const parts = (mood: number, count: number, size = 4) => {
    globals.combat_mood = mood
    return Array.from({ length: count }, () => music.next(size)).join('')
  }
  assert.equal(parts(0, 2), '11')
  assert.equal(parts(1, 2), '22')
  assert.equal(parts(2, 5), '33343')
  assert.equal(parts(0, 4), '2111')
  // A set of three parts has no fierce one
  assert.equal(parts(2, 5, 3), '33333')
})

test('a mission begins with drone and drums of its own, not with those of the menus', () => {
  const { globals, asks, started, music } = mission()
  // The menus end, and the engine sets the mission up and asks for its music
  Object.assign(globals, { interface_state: 7, interface_state_3: 5 })
  asks.start_level_music!()
  assert.deepEqual(started, [])
  Object.assign(globals, { interface_state: 2, interface_state_3: 3 })
  music.step()
  music.step()
  assert.deepEqual(started, [[2, 0]])
  music.done()
  globals.interface_state = MENUS
  music.step()
  assert.deepEqual(started[1], [1])
})
