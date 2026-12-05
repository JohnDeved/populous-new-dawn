import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding, createWorld } from '../app/model.ts'
import { createLivePerson } from '../app/live-people.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'

test('actual marker task selection vetoes mapped Tower only for candidate marked inside', () => {
  for (const [kind, inside, highBits, selected] of [
    ['tower', true, 0, false],
    ['tower', true, 0x8000, false],
    ['tower', false, 0, true],
    ['hut', true, 0, true],
    ['none', true, 0, true],
  ]) {
    const w = createWorld(3)
    const u = w.units.find(u => u.team === 'yellow' && u.kind === 'brave')
    for (const v of w.units) if (v !== u && v.team === 'yellow') v.hp = 0
    const p = (u.native = createLivePerson(w, u))
    Object.assign(p, {
      state: 17,
      flags2: inside ? 0x800000 : 0,
      computerAssignment: 0,
      workFlags: 0,
    })
    const b = kind === 'none' ? null : addBuilding(w, 'yellow', kind, u, true)
    w.land.buildingIds[(p.y >>> 9) * 128 + (p.x >>> 9)] = (b?.id ?? 0) | highBits
    for (const t of w.ai.tasks) t.flags = 0
    w.ai.cursor = 0
    w.turn = 1
    const task = w.ai.tasks[0]
    Object.assign(task, {
      type: 24,
      flags: 1,
      phase: 3,
      remaining: 0,
      selected: 0,
      mode: 0,
      route: [{ marker: 0, secondary: -1, quotas: [1, 0, 0, 0] }],
    })
    stepComputerTasks(w, 2)
    assert.deepEqual(task.members, selected ? [u.id] : [])
    assert.equal(task.selected, selected ? 1 : 0)
    assert.equal(p.state, selected ? 14 : 17)
  }
})
