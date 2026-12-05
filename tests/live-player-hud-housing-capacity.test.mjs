import assert from 'node:assert/strict'
import test from 'node:test'
import { addBuilding, createWorld, populationLimit } from '../app/model.ts'

test('authored classic player housing gives the HUD its opening capacity', () => {
  for (const [mission, expected] of [
    [1, 12],
    [2, 13],
    [3, 9],
  ])
    assert.equal(populationLimit(createWorld(mission), 'blue'), expected, `mission ${mission}`)
})

test('the player housing calculation weights only living completed own Hut tiers and caps at 200', () => {
  const w = createWorld(1)
  const home = w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
  for (const [level, expected] of [
    [1, 15],
    [2, 20],
    [3, 27],
  ]) {
    addBuilding(w, 'blue', 'hut', home, true).level = level
    assert.equal(populationLimit(w, 'blue'), expected, `tier ${level}`)
  }
  addBuilding(w, 'green', 'hut', home, true)
  addBuilding(w, 'blue', 'hut', home, true).hp = 0
  addBuilding(w, 'blue', 'hut', home, false)
  addBuilding(w, 'blue', 'camp', home, true)
  assert.equal(populationLimit(w, 'blue'), 27)

  for (let hut = 0; hut < 24; hut++) addBuilding(w, 'blue', 'hut', home, true).level = 3
  assert.equal(populationLimit(w, 'blue'), 195)
  addBuilding(w, 'blue', 'hut', home, true).level = 3
  assert.equal(populationLimit(w, 'blue'), 200)
})
