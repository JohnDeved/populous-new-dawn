import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, tick } from '../app/model.ts'
import { terrainPointHeight } from '../app/native-terrain.ts'
import { browserPosition } from '../app/world-coordinates.ts'

test('first authored M2 stone arrival places one initialized dust effect below local ground', () => {
  const world = createWorld(2)
  const site = world.levelStart.find(s => s.tribe === 0)
  for (let turn = 0; turn < 36; turn++) tick(world, 1 / 12)
  const destination = { ...site.carriers.find(c => c.index === 7).destination }
  const dust = () => world.effects.filter(fx => fx.sprite?.sequence === 'startStoneDust')
  assert.ok(site.stoneTurns.every(turn => turn === null))
  assert.equal(dust().length, 0)
  tick(world, 1 / 12)
  assert.equal(site.stoneTurns[7], 37)
  assert.equal(dust().length, 1)
  const [fx] = dust()
  const { x, z } = browserPosition(destination)
  assert.deepEqual([fx.x, fx.z], [x, z])
  assert.equal(fx.height, (terrainPointHeight(world.land, destination) - 112) / 45)
  assert.deepEqual([fx.animation.object, fx.animation.draw, fx.animation.palette, fx.turnsRemaining],
    [1160, 37, 4, 20])
})
