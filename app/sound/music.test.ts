import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../../game/game.ts'
import { Music } from './music.ts'

test('drums follow the mood, and calm down over a march after a fight', () => {
  const globals = {
    combat_mood: 0,
    music_mode: 1,
    interface_state: 2,
    draw_mode: 0,
    world_view_step: 0,
  }
  const game = { globals, events: { on: () => {} } } as unknown as Game
  const player = { start() {}, fade() {}, pause() {}, resume() {} }
  const music = new Music(game, player, () => 0)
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
