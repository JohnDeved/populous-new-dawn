// Needs `python original/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../game/built.ts'
import { Game } from '../../game/game.ts'
import type { Banks } from './banks.ts'
import { MODEL, Things } from './objects.ts'
import { Records } from './records.ts'

const skip = !isBuilt()
const AT = 0xd20000
/** Bit of `render_flags`: seen by `draw_land`, which counts the pictures after a blast. */
const COUNTED = 1

test(
  'a blast shakes models for three pictures, but not beside the window of the rules',
  { skip },
  () => {
    const game = new Game(readProgram())
    game.rules.reserve(AT + 0x1000)
    const things = new Things(game)
    things.count = 1
    things.kind[0] = MODEL
    things.address[0] = AT
    const models = { first: [0], count: [1], firstPoint: [0], scale: [1], flags: [0] }
    const records = new Records(game, { models } as unknown as Banks, things)
    const tree = game.view('object', AT)
    const pushed = (render_flags: number, recovery_counter: number) => {
      Object.assign(tree, { render_flags, recovery_counter })
      records.update()
      return records.data[22]
    }
    assert.deepEqual(
      [2, 3, 4, 0].map(count => pushed(COUNTED, count)),
      [0.5, 0.25, 0.125, 0]
    )
    assert.deepEqual(
      [1, 2, 3, 4].map(count => pushed(0, count)),
      [0, 0, 0, 0]
    )
  }
)
