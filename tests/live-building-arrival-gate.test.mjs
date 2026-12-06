import test from 'node:test'
import assert from 'node:assert/strict'
import { stepBuildingWork } from '../app/building-work.ts'

// Native task 2 (004958f0) passes 0x38 in phase 1 and 0x400 in phase 54.
// Gate 00438ca0 adds 56, comparing each signed coordinate independently.
// These continuing calls deliberately bypass the first-visit facing branch.
for (const [phase, radius, next] of [[1, 112, 3], [54, 1080, 1]]) {
  test(`building arrival phase ${phase} uses strict signed axes and the even counter gate`, () => {
    const cases = [
      ['inside both axes, outside a radial gate', 2000, 2000, 2000 + radius - 1, 2001 - radius, 0, true],
      ['exact positive X edge', 2000, 2000, 2000 + radius, 2000, 0, false],
      ['exact negative Y edge', 2000, 2000, 2000, 2000 - radius, 0, false],
      ['odd counter at destination', 2000, 2000, 2000, 2000, 1, false],
      ['even nonzero counter at destination', 2000, 2000, 2000, 2000, 2, true],
      ['65535 to 0 is adjacent as signed coordinates', 65535, 2000, 0, 2000, 0, true],
      ['32767 to 32768 is not adjacent as signed coordinates', 32767, 2000, 32768, 2000, 0, false],
    ]
    for (const [label, x, y, goalX, goalY, counter, arrived] of cases) {
      const person = { x, y, goalX, goalY, counter, assignment: 0 }
      const task = { task: 2, phase, busy: 0 }
      stepBuildingWork({ randomState: 1 }, person, task, {}, {})
      assert.equal(task.phase, arrived ? next : phase, label)
      assert.equal(person.assignment, arrived ? 16 : 0, label)
    }
  })
}
