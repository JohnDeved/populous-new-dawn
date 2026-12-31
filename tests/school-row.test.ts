/**
 * A row before a school that leads in a circle (`end_queue` in engine/buildings/queue.h). The original never comes
 * to an end there, so no judge can compare it. Each case runs in a program of its own, because without the repair
 * it never ends either, and nothing else could stop it.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { IMPROVED } from '../bridge/situation.ts'
import { packedFiles } from './packs.ts'

/** Mission with a school of Blue. */
const MISSION = 5
/** Classes of objects. All trees are scenery. */
const [PERSON, BUILDING, SCENERY] = [1, 2, 5]
const [WARRIOR, SCHOOL] = [3, 5]
/** Follows his orders, the order to enter a building, and the step in which he waits in the row. */
const [FOLLOWS_ORDERS, ENTER_BUILDING, WAITS] = [10, 8, 3]
/** Milliseconds that a case may take. */
const LIMIT = 30_000

/** Two warriors wait before the school. Behind them stands a tree that leads back to the second. */
async function circle() {
  const files = packedFiles()
  await files.load('core', `mission ${MISSION}`)
  const game = new Game(readProgram(), { readFile: files.read })
  game.boot()
  game.start(MISSION, 'single')
  const { engine, globals, state } = game
  globals.session_flags_2 |= IMPROVED
  const all = (kind: number, model?: number) => {
    const found: number[] = []
    game.each(
      one =>
        void (
          (model === undefined || (one.model === model && !one.tribe)) &&
          found.push(one.address)
        ),
      kind
    )
    return found
  }
  const school = game.view('building', all(BUILDING, SCHOOL)[0]!)
  const warriors = all(PERSON, WARRIOR).map(at => game.view('person', at))
  const tree = game.view('person', all(SCENERY)[0]!)
  for (const warrior of warriors.slice(0, 3)) {
    const number = engine.call('allocate_person_order')
    const order = game.view('order', state.orders + number * game.sizeOf('order'))
    order.command = ENTER_BUILDING
    order.a = school.id
    engine.data.setUint16(warrior.orders + 2 * warrior.order_cursor, number, true)
    warrior.state = FOLLOWS_ORDERS
    warrior.substate = WAITS
    warrior.target = warrior.work_target = school.id
  }
  const [first, second, third] = warriors as [
    (typeof warriors)[0],
    (typeof warriors)[0],
    (typeof warriors)[0],
  ]
  school.queue_head = first.id
  first.reservation_next = second.id
  second.reservation_next = tree.id
  tree.reservation_next = second.id
  /** Who stands in the row now, up to ten. */
  const row = () => {
    const ids: number[] = []
    for (let id = school.queue_head; id && ids.length < 10;) {
      ids.push(id)
      id = game.view(
        'person',
        engine.data.getUint32(globals.object_by_id + 4 * id, true)
      ).reservation_next
    }
    return ids
  }
  return { engine, school, first, second, third, tree, row }
}

const CASES: Record<string, () => Promise<void>> = {
  async 'a turn of the school'() {
    const { engine, school, first, second, row } = await circle()
    engine.call('step_building', school.address)
    assert.deepEqual(row(), [first.id, second.id])
  },
  async 'who does not wait is taken out'() {
    const { engine, school, first, second, row } = await circle()
    engine.call('prune_building_queue', school.address)
    assert.deepEqual(row(), [first.id, second.id])
  },
  async 'somebody joins'() {
    const { engine, school, first, second, third, tree, row } = await circle()
    engine.call('append_building_queue', third.address, school.address)
    assert.deepEqual(row(), [first.id, second.id, tree.id, third.id])
  },
  async 'somebody whom the row does not know looks for his place'() {
    const { engine, third, first, second, row } = await circle()
    third.order_aux = 1
    engine.call('step_enter_building_order', third.address)
    const [one, two, ...rest] = row()
    assert.deepEqual([one, two], [first.id, second.id])
    assert.ok(rest.length < 3, `${rest}`)
  },
}

const [, , only] = process.argv
if (only) await CASES[only]!()
else
  for (const name of Object.keys(CASES))
    test(
      `a row before a school that leads in a circle ends: ${name}`,
      { skip: !isBuilt() || !isPacked() },
      () => {
        const { status, signal, stderr } = spawnSync(
          process.execPath,
          [import.meta.filename, name],
          {
            timeout: LIMIT,
            killSignal: 'SIGKILL',
            encoding: 'utf8',
          }
        )
        assert.equal(signal, null, 'it never ends')
        assert.equal(status, 0, stderr)
      }
    )
