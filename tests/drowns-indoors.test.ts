/**
 * The ground can sink below a building with people inside (`update_person_health` in engine/people/health.cpp). The
 * original lets them drown in there. Then they move out of the list of a cell that they are not in, and the list can
 * become a circle: the game never ends its turn.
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
const [PERSON, BUILDING] = [1, 2]
const [WARRIOR, SCHOOL] = [3, 5]
/** `person.state` */
const DROWNS = 2
/** Bits of `flags2`: in the list of a cell, and inside a building. */
const [IN_CELL, INSIDE] = [0x20000, 0x800000]

async function drowns(isImproved: boolean) {
  const files = packedFiles()
  await files.load('core', `mission ${MISSION}`)
  const game = new Game(readProgram(), { readFile: files.read })
  game.boot()
  game.start(MISSION, 'single')
  const { engine, globals } = game
  if (isImproved) globals.session_flags_2 |= IMPROVED
  else globals.session_flags_2 &= ~IMPROVED
  const first = (kind: number, wanted: number) => {
    let found = 0
    game.each(({ model, tribe, address }) => {
      if (!tribe && model === wanted) found ||= address
    }, kind)
    return found
  }
  const person = game.view('person', first(PERSON, WARRIOR))
  engine.call('enter_building', person.address, first(BUILDING, SCHOOL))
  assert.equal(person.flags2 & (IN_CELL | INSIDE), INSIDE, 'he is inside, and in no cell')
  // Water, without changing the land
  const water = game.hooks.add('person_is_drowning', { replace: () => 1 })
  engine.call('update_person_health', person.address)
  water()
  assert.equal(person.state, DROWNS)
  return person.flags2 & (IN_CELL | INSIDE)
}

const skip = !isBuilt() || !isPacked()

test('who drowns inside a building leaves it first', { skip }, async () => {
  assert.equal(await drowns(true), IN_CELL)
  // As the original: he is in no cell, and the next step takes him out of it
  assert.equal((await drowns(false)) & IN_CELL, 0)
})
