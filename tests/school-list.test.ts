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
const [PERSON, BUILDING, WARRIOR, SCHOOL] = [1, 2, 3, 5]
/** Bits of `cell.building`: which building or plan stands there. */
const NUMBER = 0x3ff

/** A Warrior is inside the school. Then he lies somewhere else and dies. Gives who is in the list of the school. */
async function afterDeath(
  isImproved: boolean,
  where: 'another house' | 'open land'
): Promise<number[]> {
  const files = packedFiles()
  await files.load('core', `mission ${MISSION}`)
  const game = new Game(readProgram(), { readFile: files.read })
  game.boot()
  game.start(MISSION, 'single')
  const { engine, globals, state } = game
  if (isImproved) globals.session_flags_2 |= IMPROVED
  else globals.session_flags_2 &= ~IMPROVED
  const all = (kind: number) => {
    const found: { id: number; address: number; model: number; tribe: number }[] = []
    game.each(
      ({ id, address, model, tribe }) => void found.push({ id, address, model, tribe }),
      kind
    )
    return found
  }
  const houses = all(BUILDING)
  const school = houses.find(({ model, tribe }) => model === SCHOOL && !tribe)!
  const warrior = all(PERSON).find(({ model, tribe }) => model === WARRIOR && !tribe)!
  engine.call('enter_building', warrior.address, school.address)
  const list = () =>
    Array.from({ length: 6 }, (_, i) =>
      engine.data.getUint16(school.address + 0x86 + 2 * i, true)
    ).filter(Boolean)
  assert.ok(list().includes(warrior.id), 'he is inside')

  const { x, y } = game.view('person', warrior.address)
  const cell = game.view('cell', state.cells + game.sizeOf('cell') * ((y >> 9) * 128 + (x >> 9)))
  const there = where === 'open land' ? 0 : houses.find(one => one.address !== school.address)!.id
  cell.building = (cell.building & ~NUMBER) | there
  engine.call('delete_object', warrior.address)
  return list()
}

const skip = !isBuilt() || !isPacked()
test('a school forgets who dies at another house', { skip }, async () => {
  assert.deepEqual(await afterDeath(true, 'another house'), [])
})
test('without improved gameplay it keeps him, as the original does', { skip }, async () => {
  assert.equal((await afterDeath(false, 'another house')).length, 1)
  assert.deepEqual(await afterDeath(false, 'open land'), [])
})
