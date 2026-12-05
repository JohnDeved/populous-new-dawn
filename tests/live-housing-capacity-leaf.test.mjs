import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding, createWorld } from '../app/model.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'

test('actual Mission 2 producer requests a Hut only below the housing threshold', () => {
  for (const [extra, expectedCapacity] of [
    ['none', 16],
    ['camp', 16],
    ['hut', 19],
    ['enemyHut', 16],
    ['deadHut', 16],
    ['barePlan', 16],
  ]) {
    for (const difference of [-1, 0, 1]) {
      const w = createWorld(2)
      const home = w.units.find(u => u.team === 'green' && u.kind === 'shaman')
      if (extra !== 'none') {
        const b = addBuilding(
          w,
          extra === 'enemyHut' ? 'blue' : 'green',
          extra === 'camp' ? 'camp' : 'hut',
          home,
          extra !== 'barePlan'
        )
        if (extra === 'deadHut') b.hp = 0
        if (extra === 'barePlan') assert.equal(!!b.preparation, false)
      }
      w.ai.states &= ~512
      w.ai.flags |= 0x400
      w.ai.constructionBase = 0x8232
      w.ai.attributes[10] = expectedCapacity + difference
      w.turn = 60
      const old = w.ai.tasks.filter(t => t.flags & 1)
      stepComputerTasks(w, 3)
      const added = w.ai.tasks.filter(t => t.flags & 1 && !old.includes(t) && t.type === 0)
      assert.deepEqual(
        added.map(t => t.requested),
        difference > 0 ? [1] : [],
        [extra, difference].join('/')
      )
    }
  }
})
