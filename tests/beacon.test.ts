// A place that an ally shows, with the real engine. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { likeSize } from '../app/picture/settings.ts'
import { addSmoke, addTab, beacons, isBeaconTab } from '../bridge/beacon.ts'
import { isBuilt, isPacked } from '../bridge/built.ts'
import { Screen } from '../bridge/match-memory.ts'
import { sumOf } from '../bridge/match-sum.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
const [STATE, IMAGE] = [0x89d178, 0x432b0 + 2000 * 179]
const ALLY = 2

async function world() {
  const game = await begin()
  const play = (turns: number) => {
    for (let i = 0; i < turns * 3; i++) game.tick({ turn: i % 3 === 0, controls() {} })
  }
  const all = () =>
    [...beacons(game)].map(({ address, tribe, x, y }) => ({
      seat: tribe,
      x,
      y,
      left: game.view('effect', address).life,
    }))
  play(3)
  return { game, play, all }
}

test('smoke shows a place for ten seconds, and no turn knows of it', { skip }, async () => {
  const { game, play, all } = await world()
  const before = sumOf(game.engine)
  addSmoke(game, ALLY, 12_000, 65_000)
  assert.equal(sumOf(game.engine), before)
  assert.deepEqual(all(), [{ seat: ALLY, x: 12_000, y: 65_000, left: 120 }])
  play(119)
  assert.equal(all()[0]!.left, 1)
  play(1)
  assert.deepEqual(all(), [])
  // More than fit in an instant do no harm
  for (let i = 0; i < 300; i++) addSmoke(game, ALLY, i * 200, 500)
  assert.ok(all().length > 8 && all().length <= 160)
  play(121)
  assert.deepEqual(all(), [])
})

test('it stays as it is when a match goes back', { skip }, async () => {
  const { game, play, all } = await world()
  addSmoke(game, ALLY, 5000, 6000)
  play(20)
  const { engine } = game
  const seen = engine.bytes.slice(STATE, STATE + IMAGE)
  for (const { address } of beacons(game)) engine.call('delete_object', address)
  assert.deepEqual(all(), [])
  new Screen(game).bringAlong(seen)
  assert.deepEqual(all(), [{ seat: ALLY, x: 5000, y: 6000, left: 100 }])
  play(100)
  assert.deepEqual(all(), [])
})

test('a tab leads to what the player does not see, and goes by itself', { skip }, async () => {
  const { game, play } = await world()
  const { player, globals } = game
  const tabs = () => game.list('messages', 'message', 32).filter(isBeaconTab)
  const others = globals.message_count
  assert.equal(addTab(game, ALLY, player.camera_x, player.camera_y), false, 'he looks there')
  const [x, y] = [(player.camera_x + 0x8000) & 0xffff, player.camera_y]
  assert.equal(addTab(game, ALLY, x, y), true)
  const [tab] = tabs()
  assert.equal(tab!.tribe, ALLY + 1)
  assert.equal(tab!.target_cell, (y & 0xfe00) | ((x >> 8) & 0xfe))
  assert.equal(globals.message_count, others + 1)
  play(121)
  assert.equal(tabs().length, 0)
})

test('the page says which resolution shows as much', () => {
  assert.equal(likeSize(1), 'like 640 x 480 in the original')
  assert.equal(likeSize(1.5), 'like 1280 x 720 in version 1.5')
  assert.equal(likeSize(1.3), 'between 800 x 600 and 1280 x 720')
  assert.equal(likeSize(2.25), 'like 1920 x 1080 in version 1.5')
  for (let seen = 1; seen < 2.26; seen += 0.05) assert.ok(!likeSize(seen).includes('undefined'))
})
