import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding, createWorld } from '../app/model.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'

test('Mission 2 producer publishes a training request only for a live finished own camp', () => {
  for (const kind of ['authored', 'unfinished', 'enemy', 'none', 'replacement', 'wrongModel']) {
    const w = createWorld(2)
    const camp = w.buildings.find(b => b.team === 'green' && b.kind === 'camp')
    const home = w.units.find(u => u.team === 'green' && u.kind === 'shaman')
    assert.ok(camp && home)
    w.ai.states = (w.ai.states & ~512) | 64
    w.ai.flags |= 0x400
    w.ai.constructionBase = 0x8232
    w.ai.attributes[10] = 0
    w.ai.attributes[7] = 100
    let expected = 0
    if (kind === 'authored') expected = camp.id
    else if (kind === 'unfinished') camp.progress = 0.75
    else if (kind === 'enemy') camp.team = 'blue'
    else {
      camp.hp = 0
      if (kind === 'replacement') expected = addBuilding(w, 'green', 'camp', home, true).id
      if (kind === 'wrongModel') addBuilding(w, 'green', 'temple', home, true)
    }
    const before = w.ai.tasks.filter(t => t.flags & 1)
    w.turn = 60
    stepComputerTasks(w, 3)
    const added = w.ai.tasks.filter(t => t.flags & 1 && !before.includes(t) && t.type === 6)
    assert.deepEqual(
      added.map(t => t.target),
      expected ? [expected] : [],
      kind
    )
  }
})
