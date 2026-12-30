// Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
/** See bridge/campaign.test.ts. */
import cases from '../bridge/campaign.json' with { type: 'json' }
import { NEXT, RESULT, startCampaign, WON } from '../bridge/campaign.ts'
import { Game } from '../bridge/game.ts'
import { MISSIONS, STAR_MAP } from '../bridge/situation.ts'
import { packedFiles } from './packs.ts'

const OPEN = 4

test(
  'a campaign can go on with any mission, with the levels open as in the original',
  { skip: !isBuilt() || !isPacked() },
  async () => {
    const files = packedFiles()
    await files.load('core', 'menu', 'star map', 'levels')
    const game = new Game(readProgram(), { readFile: files.read })
    const { globals, engine } = game
    let films = 0
    game.events.on('play_video', () => void films++)
    game.boot()
    for (let mission = 1; mission <= MISSIONS; mission++) {
      startCampaign(game, mission)
      game.tick()
      assert.equal(globals.interface_state, STAR_MAP)
      const bodies = game.list('star_map_bodies', 'star_map_body', MISSIONS)
      assert.equal(bodies[globals.star_map_body]!.level, mission)
      const before = 2 ** (mission - 1) - 1
      let [won, seen] = [0, 0]
      for (let i = 0; i < MISSIONS; i++) {
        const flags = engine.bytes[engine.address('campaign_record') + RESULT + i * NEXT]!
        if (flags & WON) won |= 1 << i
        if (flags & (WON | OPEN)) seen |= 1 << i
      }
      assert.equal(won, before)
      // Won until then, in this order
      const line = cases
        .map(one => one.split(' '))
        .find(one => one[0] === (before >> 1).toString(16) && one[2] === String(mission - 1))
      const after = mission === 1 ? '1' : line![3]
      assert.equal(seen.toString(16), after, `mission ${mission}`)
    }
    assert.equal(films, 0)
  }
)
