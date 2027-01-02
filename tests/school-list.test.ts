/**
 * Who is thrown out of a school keeps his place in its list (`leave_building_slot` in engine/buildings/occupants.cpp).
 * If he died at another building, the original kept his number for ever. The school later threw out whatever had got
 * it, and the game never ended its turn.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { IMPROVED } from '../bridge/situation.ts'
import { packedFiles } from './packs.ts'

/** Mission with a school of Blue. */
const MISSION = 5
/** Classes of objects, and models. */
const [PERSON, BUILDING, SCENERY] = [1, 2, 5]
const [WARRIOR, SCHOOL] = [3, 5]
/** Bit of `building.building_flags`. */
const TRAINS = 0x80
/** Bits of `cell.building`: which building or plan stands there. */
const NUMBER = 0x3ff

/** A Warrior is in the list of the school, and something of this class stands in the cell where he is now. */
async function thrownOut(isImproved: boolean, onto?: number) {
  const files = packedFiles()
  await files.load('core', `mission ${MISSION}`)
  const game = new Game(readProgram(), { readFile: files.read })
  game.boot()
  game.start(MISSION, 'single')
  const { engine, globals, state } = game
  if (isImproved) globals.session_flags_2 |= IMPROVED
  else globals.session_flags_2 &= ~IMPROVED
  const all = (
    kind: number,
    isOne: (one: { model: number; tribe: number; id: number }) => boolean
  ) => {
    const found: { id: number; address: number }[] = []
    game.each(one => void (isOne(one) && found.push({ id: one.id, address: one.address })), kind)
    return found
  }
  const school = all(BUILDING, ({ model, tribe }) => model === SCHOOL && !tribe)[0]!
  const [warrior, other] = all(PERSON, ({ model, tribe }) => model === WARRIOR && !tribe)
  engine.call('enter_building', warrior!.address, school.address)
  const at = school.address + 0x86
  const list = () =>
    Array.from({ length: 6 }, (_, i) => engine.data.getUint16(at + 2 * i, true)).filter(Boolean)
  assert.ok(list().includes(warrior!.id), 'he is inside')

  const { x, y } = game.view('person', warrior!.address)
  const row = (y >> 9) * 128 + (x >> 9)
  const cell = game.view('cell', state.cells + game.sizeOf('cell') * row)
  const there = onto ? all(onto, ({ id }) => id <= NUMBER && id !== school.id)[0]!.id : 0
  cell.building = (cell.building & ~NUMBER) | there
  return { engine, game, school, warrior: warrior!, other: other!, at, list }
}
async function afterDeath(isImproved: boolean, onto?: number, isHypnotised = false) {
  const { engine, game, warrior, list } = await thrownOut(isImproved, onto)
  // He was of this tribe until he died, and gets his own one back
  if (isHypnotised) game.view('person', warrior.address).tribe = 1
  engine.call('delete_object', warrior.address)
  return list()
}

const skip = !isBuilt() || !isPacked()
test('a school forgets who dies at another house', { skip }, async () => {
  assert.deepEqual(await afterDeath(true, BUILDING), [])
  assert.deepEqual(await afterDeath(true, BUILDING, true), [])
})
test('without improved gameplay it keeps him, as the original does', { skip }, async () => {
  assert.equal((await afterDeath(false, BUILDING)).length, 1)
  assert.deepEqual(await afterDeath(false), [])
})
test('who stands on a plan and goes away leaves the school too', { skip }, async () => {
  // Anything that is no building does here, and no plan stands at the start
  for (const isImproved of [true, false]) {
    const { engine, warrior, list } = await thrownOut(isImproved, SCENERY)
    engine.call('leave_building', warrior.address)
    assert.equal(list().length, isImproved ? 0 : 1)
  }
})
test('a school forgets a number that an older save has left in it', { skip }, async () => {
  const { engine, game, school, warrior, other, at, list } = await thrownOut(true)
  // Who is really inside stays. The other one stands somewhere else, and has got the number of somebody dead
  engine.data.setUint16(at + 2, other.id, true)
  const { inside } = game.view('building', school.address)
  game.view('building', school.address).inside = inside + 1
  engine.call('step_training_conversion', school.address)
  assert.deepEqual(list(), [warrior.id])
  assert.equal(game.view('building', school.address).inside, inside)

  // With nobody left inside it does not train, or its panel would stay open
  engine.data.setUint16(at, other.id, true)
  game.view('building', school.address).building_flags |= TRAINS
  engine.call('step_training_conversion', school.address)
  const { inside: left, building_flags } = game.view('building', school.address)
  assert.deepEqual([list(), left, building_flags & TRAINS], [[], 0, 0])
})
