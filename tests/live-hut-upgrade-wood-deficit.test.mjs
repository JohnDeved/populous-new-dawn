import assert from 'node:assert/strict'
import test from 'node:test'
import { browserPosition, buildingPose, createWorld, tick } from '../app/model.ts'
import { buildingOutsidePoint } from '../app/building-shapes.ts'

// Mature-Hut caller 0040513f asks 0040b4f0 for the next model's remaining wood.
test('an occupied Hut matures only with sufficient wood in its entrance cell', () => {
  for (const [amount, offset, upgrades] of [
    [0, 0, false], [299, 0, false], [300, 0, true], [301, 0, true], [300, 512, false],
  ]) {
    const world = createWorld(1)
    while (world.turn < 175) tick(world, 1 / 12)
    const hut = world.buildings.find(o => o.id === 36)
    assert.equal(hut.counter, 175)
    assert.deepEqual(world.units.filter(u => u.inside === hut.id).map(u => u.id), [1186])
    const door = buildingOutsidePoint(buildingPose(hut))
    if (amount) {
      world.trees.push({ id: world.nextId++, model: 11, logs: amount / 100,
        ...browserPosition({ x: (door.x + offset) & 65535, y: door.y }) })
    }
    hut.upgrade = 2392
    tick(world, 1 / 12)
    assert.equal(world.turn, 176)
    assert.equal(hut.level, upgrades ? 2 : 1)
    assert.equal(hut.progress, upgrades ? 1 / 3 : 1)
    assert.equal(hut.upgrade, upgrades ? 0 : 2400)
  }
})
