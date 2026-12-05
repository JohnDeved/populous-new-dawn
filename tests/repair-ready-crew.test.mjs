import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/model.ts'
import { dispatchConstructionCrew } from '../app/construction-runtime.ts'
import { BuilderTask as Task } from '../app/building-workers.ts'

function dispatch(counter, repairDelay, lastTask = Task.Work) {
  const world = createWorld()
  const hut = world.buildings.find(b => b.team === 'blue' && b.kind === 'hut')
  const workers = world.units.filter(u => u.team === 'blue' && u.kind === 'brave').slice(0, 4)
  assert.equal(workers.length, 4)
  hut.counter = counter
  hut.damageState = { plan: { remaining: 100, repairDelay } }
  hut.builders = workers.map(u => u.id)
  for (const [i, worker] of workers.entries()) {
    Object.assign(worker, {
      work: hut.id,
      cargo: 0,
      tree: null,
      builder: {
        task: i === 3 ? lastTask : Task.Work,
        busy: Number(i === 0),
        phase: 0,
        restart: false,
      },
    })
  }
  dispatchConstructionCrew(world, hut, workers)
  return [hut.damageState.plan.repairDelay, workers.map(u => u.builder.task)]
}

test('repair resume dispatches idle workers in crew order, skipping busy workers', () => {
  const { Work, Fetch } = Task
  assert.deepEqual(dispatch(15, 1), [1, [Work, Work, Work, Work]])
  assert.deepEqual(dispatch(16, 5), [3, [Work, Work, Work, Work]])
  assert.deepEqual(dispatch(16, 1), [0, [Work, Fetch, Fetch, Work]])
})

test('existing fetch assignment limits new dispatch to the first idle crew slot', () => {
  const { Work, Fetch } = Task
  assert.deepEqual(dispatch(15, 0, Fetch), [0, [Work, Work, Work, Fetch]])
  assert.deepEqual(dispatch(16, 0, Fetch), [0, [Work, Fetch, Work, Fetch]])
})
