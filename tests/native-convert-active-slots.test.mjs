import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/model.ts'
import { requestConvertTask } from '../app/computer-convert.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'
import { createLivePerson } from '../app/live-people.ts'

test('Convert phase 8 counts only active low bits and keeps the original timer boundary', () => {
  for (const [others, initial, expected, phase] of [
    [[2, 4, 0, 0, 0, 0, 0, 0, 128], 0, 1, 8],
    [[2, 4, 3, 6, 9, 0, 0, 0, 129], 0, 4, 8],
    [Array(9).fill(255), 591, 601, 3],
    [Array(9).fill(255), 65534, 8, 8],
  ]) {
    const w = createWorld(3)
    assert.equal(w.ai.tasks.length, 10)
    for (const task of w.ai.tasks) task.flags = 0
    assert.ok(requestConvertTask(w.ai, 4, 1))
    const shaman = w.units.find(u => u.team === 'yellow' && u.kind === 'shaman')
    const person = shaman.native ??= createLivePerson(w, shaman)
    person.state = 17
    person.flags2 |= 2
    for (const wild of w.units.filter(u => u.team === 'wild').slice(0, 8)) {
      wild.x = shaman.x
      wild.z = shaman.z
    }
    const task = w.ai.tasks[0]
    Object.assign(task, { phase: 8, elapsed: initial, target: ((person.x >>> 8) & 254) | (person.y & 0xfe00) })
    for (const [index, flags] of others.entries()) Object.assign(w.ai.tasks[index + 1], { flags, type: 0 })
    w.ai.cursor = 0
    w.turn = 1
    stepComputerTasks(w, 2)
    assert.deepEqual([task.elapsed, task.phase], [expected, phase])
  }
})
