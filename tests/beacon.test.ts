// A place that an ally shows, with the real engine. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { likeSize } from '../app/picture/settings.ts'
import { addSmoke, addTab, beacons, isBeaconTab } from '../bridge/beacon.ts'
import { isBuilt, isPacked } from '../bridge/built.ts'
import type { Game } from '../bridge/game.ts'
import { Screen } from '../bridge/match-memory.ts'
import { sumOf } from '../bridge/match-sum.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
const [STATE, IMAGE] = [0x89d178, 0x432b0 + 2000 * 179]
const [ALLY, BUILDING] = [2, 2]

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

/** Every object that hangs in the list of a cell has to stand there, and no list goes in a circle. */
function checkLists({ engine: { data }, state: { cells, objects } }: Game) {
  for (let cell = 0; cell < 16_384; cell++) {
    let count = 0
    for (let id = data.getUint16(cells + 16 * cell + 6, true); id; count++) {
      const at = objects + 179 * id
      assert.ok(count < 2000 && data.getUint8(at + 0x2a), `cell ${cell} has ${id}, which is gone`)
      const own = (data.getUint8(at + 0x40) >> 1) * 128 + (data.getUint8(at + 0x3e) >> 1)
      assert.equal(own, cell, `object ${id} hangs in the wrong cell`)
      id = data.getUint16(at + 0x20, true)
    }
  }
}

test('a building that comes there meanwhile does no harm', { skip }, async () => {
  const { game, play, all } = await world()
  const { engine } = game
  let moved = 0
  const places: { x: number; y: number }[] = []
  game.each(({ x, y }) => void places.push({ x, y }), BUILDING)
  assert.ok(places.length > 0)
  for (const { x, y } of places)
    for (const [aside, ahead] of [
      [-512, 0],
      [0, 0],
      [512, 0],
      [0, 512],
      [0, -512],
    ] as const) {
      const place = { x: (x + aside) & 0xffff, y: (y + ahead) & 0xffff }
      addSmoke(game, ALLY, place.x, place.y)
      const [smoke] = beacons(game)
      moved += Number(smoke!.x !== place.x || smoke!.y !== place.y)
      // As if it had been there before the building
      engine.borrow(8, at => {
        engine.data.setUint16(at, place.x, true)
        engine.data.setUint16(at + 2, place.y, true)
        engine.data.setInt16(at + 4, smoke!.height, true)
        engine.call('move_object', smoke!.address, at)
      })
      const seen = engine.bytes.slice(STATE, STATE + IMAGE)
      engine.call('delete_object', smoke!.address)
      new Screen(game).bringAlong(seen)
      checkLists(game)
      assert.deepEqual(all(), [{ seat: ALLY, ...place, left: 120 }])
      engine.call('delete_object', [...beacons(game)][0]!.address)
      checkLists(game)
    }
  assert.ok(moved > 0, 'the engine puts some on a roof')
  play(3)
  checkLists(game)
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
