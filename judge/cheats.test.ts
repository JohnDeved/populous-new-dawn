// The cheats of the original by the key that a browser leaves to us. Needs the built rules and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked } from '../game/built.ts'
import { CHEATS_ON } from '../game/situation.ts'
import { Keys } from '../app/controls/keys.ts'
import { begin } from './first.ts'

test('the key below Escape and digits are the cheats of the original', async t => {
  if (!isBuilt() || !isPacked()) return t.skip()
  const game = await begin()
  const keys = new Keys(game)
  keys.mission()
  const { globals } = game
  const press = (place: string, down: boolean) => {
    const code = down ? keys.press(place, '') : keys.release(place)
    let isSent = false
    for (let i = 0; i < 12; i++)
      game.tick({
        turn: i % 3 === 0,
        controls() {
          if (!isSent && code !== undefined) game.key(code, down)
          isSent = true
        },
      })
  }
  const tap = (place: string) => {
    press(place, true)
    press(place, false)
  }
  /** Bit of `tribe.flags`: spells cost nothing. */
  const isFree = () => (game.tribe(globals.player_tribe).flags & 8) !== 0
  press('Backquote', true)
  tap('Digit2')
  assert.ok(!isFree(), 'no cheat before they are on')
  tap('Digit0')
  assert.ok(globals.session_flags & CHEATS_ON)
  press('Backquote', false)
  tap('Digit2')
  assert.ok(!isFree(), 'digits alone still pick groups')
  press('IntlBackslash', true)
  tap('Digit2')
  assert.ok(isFree())
  tap('Digit0')
  assert.ok(!(globals.session_flags & CHEATS_ON))
})
