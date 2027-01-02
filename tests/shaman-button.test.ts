// A right click on the portrait of the Shaman. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked } from '../bridge/built.ts'
import { IMPROVED } from '../bridge/situation.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
/** Id of the portrait, and bit of `tribe.flags`: only people nearby count. */
const [PORTRAIT, NEAR] = [41, 0x80]
const FAR = 0x6000
/** The longest flight takes less. */
const ARRIVES = 60
/** The short way around the world. */
const short = (way: number) => (way << 16) >> 16

/** How far from her the camera is before and after the click. `shown`: it has gone to her before, in the same way. */
async function visit({ improved = true, near = false, shown = false }) {
  const game = await begin()
  const { engine, globals, player } = game
  if (improved) globals.session_flags_2 |= IMPROVED
  else globals.session_flags_2 &= ~IMPROVED
  const { controls, camera } = connect(game)
  engine.call('set_up_menus')
  let ticks = 0
  const run = (count: number) => {
    for (; count; count--) {
      controls.move(0.025)
      game.tick({ turn: ticks++ % 3 === 0, controls: () => controls.deliver() })
    }
    camera.at(1, 1)
  }
  run(3)
  const shaman = game.view('person', player.shaman)
  const away = () =>
    Math.hypot(short(player.camera_x - shaman.x), short(player.camera_y - shaman.y))
  const click = () => {
    const portrait = game.view('button', engine.call('find_button', PORTRAIT))
    assert.equal(portrait.on_right, engine.address('visit_follower'))
    engine.call('visit_follower', portrait.address)
    run(ARRIVES)
  }
  if (shown) click()
  if (near) player.flags |= NEAR
  player.camera_x = (shaman.x + FAR) & 0xffff
  player.camera_y = (shaman.y + FAR) & 0xffff
  run(6)
  const before = away()
  click()
  return [before > FAR, away() < 512]
}

test('the camera goes to the Shaman, also while only people nearby count', { skip }, async () => {
  for (const near of [false, true])
    for (const shown of [false, true])
      assert.deepEqual(await visit({ near, shown }), [true, true], `near ${near}, shown ${shown}`)
})

test('in the original gameplay it does not find her far away in that mode', { skip }, async () => {
  const original = { improved: false }
  assert.deepEqual(await visit(original), [true, true])
  assert.deepEqual(await visit({ ...original, near: true }), [true, false])
  assert.deepEqual(await visit({ ...original, near: true, shown: true }), [true, true])
})
