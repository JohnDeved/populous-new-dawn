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
/** Ticks. The longest flight takes less, and so does a ghost. */
const ARRIVES = 60
/** A class of objects, the spell Ghost Army, and the scan code of Shift. */
const [EFFECT, GHOST_ARMY, SHIFT] = [7, 12, 0x2a]
/** The Shaman as a kind of people, and the kinds of work in a table of people. */
const [SHAMAN, TASKS] = [7, 6]
/** The short way around the world. */
const short = (way: number) => (way << 16) >> 16

async function mission(improved: boolean) {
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
  const shown = engine.address('people_shown_last') + 2 * SHAMAN * TASKS
  return {
    player,
    shaman,
    run,
    away: () => Math.hypot(short(player.camera_x - shaman.x), short(player.camera_y - shaman.y)),
    /** The answer is the number of whom it shows. */
    click(withShift = false) {
      const portrait = game.view('button', engine.call('find_button', PORTRAIT))
      assert.equal(portrait.on_right, engine.address('visit_follower'))
      const shift = engine.address('keys_down') + SHIFT
      engine.bytes[shift] = Number(withShift)
      engine.call('visit_follower', portrait.address)
      engine.bytes[shift] = 0
      run(ARRIVES)
      return engine.data.getUint16(shown, true)
    },
    /** One more of her. */
    addGhost() {
      engine.call('create_object', EFFECT, GHOST_ARMY, shaman.tribe, shaman.address + 0x3d)
      run(ARRIVES)
    },
  }
}

/** Whether a click finds her from far away. `shown`: one has done it before. */
async function visit({ improved = true, near = false, shown = false }) {
  const { player, shaman, run, away, click } = await mission(improved)
  if (shown) click()
  if (near) player.flags |= NEAR
  player.camera_x = (shaman.x + FAR) & 0xffff
  player.camera_y = (shaman.y + FAR) & 0xffff
  run(6)
  assert.ok(away() > FAR)
  click()
  return away() < 512
}

test('the camera goes to the Shaman, also while only people nearby count', { skip }, async () => {
  for (const near of [false, true])
    for (const shown of [false, true])
      assert.ok(await visit({ near, shown }), `near ${near}, shown ${shown}`)
})

test('in the original gameplay it does not find her far away in that mode', { skip }, async () => {
  const original = { improved: false }
  assert.ok(await visit(original))
  assert.ok(!(await visit({ ...original, near: true })))
  assert.ok(await visit({ ...original, near: true, shown: true }))
})

test('with Shift the clicks go round her and her ghosts, without it to her', { skip }, async () => {
  for (const improved of [false, true]) {
    const { shaman, click, addGhost } = await mission(improved)
    addGhost()
    addGhost()
    const round = [1, 2, 3].map(() => click(true))
    assert.equal(new Set(round).size, 3, `improved ${improved}: ${round}`)
    assert.ok(round.includes(shaman.id))
    assert.deepEqual(
      [4, 5, 6].map(() => click(true)),
      round
    )
    assert.deepEqual([click(), click()], [shaman.id, shaman.id])
  }
})
