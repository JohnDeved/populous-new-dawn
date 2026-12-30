// Needs `python engine/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from './built.ts'
/**
 * What the original opened after wins of 60 random campaigns. Each line: levels won before and
 * open before, as bits, the level that is won now, levels open afterwards, the one that the star
 * map proposes, and the screen that comes: 10 the star map, 12 the credits.
 */
import cases from './campaign.json' with { type: 'json' }
import { Game } from './game.ts'
import { MISSIONS, WON as WON_NOW } from './situation.ts'

const [WON, OPEN] = [1, 4]
const [FIRST_RECORD, RECORD] = [0x60, 0xa4]

const has = (bits: string | undefined, level: number) => (parseInt(bits!, 16) >> (level - 1)) & 1

test('the levels open as in the original', { skip: !isBuilt() }, () => {
  const game = new Game(readProgram())
  const { globals, engine } = game
  const size = game.sizeOf('star_map_body')
  globals.star_map_bodies = engine.allocate(MISSIONS * size)
  globals.star_map_body_count = MISSIONS
  const bodies = game.list('star_map_bodies', 'star_map_body', MISSIONS)
  bodies.forEach((body, i) => (body.level = MISSIONS - i))
  const flagsOf = (level: number) =>
    engine.address('campaign_record') + FIRST_RECORD + (level - 1) * RECORD
  const levels = Array.from({ length: MISSIONS }, (_, i) => i + 1)
  for (const line of cases) {
    const [won, open, now, after, next, screen] = line.split(' ') as string[]
    for (const level of levels) {
      const flags = (has(won, level) ? WON : 0) | (has(open, level) ? OPEN : 0)
      engine.data.setUint32(flagsOf(level), flags | (level === Number(now) ? WON : 0), true)
    }
    globals.session_flags = WON_NOW
    engine.call('choose_star_map_level', Number(now))
    engine.call('unlock_next_levels', 1)
    const opened = levels.filter(level => engine.data.getUint32(flagsOf(level), true) & OPEN)
    assert.deepEqual(
      opened,
      levels.filter(level => has(after, level)),
      line
    )
    assert.equal(bodies[globals.star_map_next]!.level, Number(next), line)
    assert.equal(globals.interface_state_2, Number(screen), line)
  }
})
