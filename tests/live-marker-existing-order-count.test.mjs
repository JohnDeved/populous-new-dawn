import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/model.ts'
import { missionData } from '../app/mission-data.ts'
import { createLivePerson } from '../app/live-people.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'

test('actual marker task suppresses recruitment when matching active route already fills quota', () => {
  for (const [model, location, state, disabled, immediate, expected] of [
    [11, 'primary', 10, 0, 0, true],
    [11, 'secondary', 33, 0, 0, false],
    [25, 'primary', 33, 0, 0, true],
    [25, 'secondary', 10, 0, 0, true],
    [25, 'other', 10, 0, 0, false],
    [25, 'primary', 17, 0, 0, false],
    [25, 'primary', 10, 1, 0, false],
    [11, 'primary', 10, 0, 3, false],
    [3, 'secondary', 10, 0, 25, true],
  ]) {
    const w = createWorld(3)
    const u = w.units.find(u => u.team === 'yellow' && u.kind === 'brave')
    const p = (u.native = createLivePerson(w, u))
    const markers = missionData(3).level.markers
    const primary = 0
    const secondary = markers.findIndex(m => (m & 0xfefe) !== (markers[primary] & 0xfefe))
    const other = markers.findIndex(
      m => ![markers[primary] & 0xfefe, markers[secondary] & 0xfefe].includes(m & 0xfefe)
    )
    const cell = markers[{ primary, secondary, other }[location]] ^ 0x0101
    Object.assign(p, {
      state,
      commandStatus: 25,
      commandCursor: 2,
      immediateCommand: immediate ? 2 : 0,
    })
    p.commands[2] = 1
    Object.assign(w.buildingOrders.records[1], {
      model,
      flags: disabled,
      a: model === 11 ? cell : (cell & 255) << 8,
      b: cell & 0xff00,
    })
    Object.assign(w.buildingOrders.records[2], { model: immediate, flags: 0 })
    for (const t of w.ai.tasks) t.flags = 0
    w.ai.cursor = 0
    w.ai.flags &= ~2
    w.turn = 1
    const task = w.ai.tasks[0]
    Object.assign(task, {
      type: 24,
      flags: 1,
      phase: 0,
      mode: 0,
      route: [{ marker: primary, secondary, quotas: [1, 0, 0, 0] }],
    })
    stepComputerTasks(w, 2)
    assert.equal(
      task.phase,
      expected ? 6 : 3,
      [model, location, state, disabled, immediate].join('/')
    )
  }
})
