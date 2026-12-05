import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, addBuilding, ensureBuildingDamage } from '../app/model.ts'
import { stepBuildingGroundResponse } from '../app/building-runtime.ts'
import { emitBlastWave } from '../app/spell-effects-runtime.ts'

test('the terminal Hut ground-collapse path emits its authored wave in both level modes', () => {
  for (const special of [false, true]) {
    for (const reason of [1, 2]) {
      const world = createWorld(1)
      const mode = 0x04000000
      world.manaWorld.loadFlags = (world.manaWorld.loadFlags & ~mode) | (special ? mode : 0)
      const hut = world.buildings.find(building => building.kind === 'hut')
        ?? addBuilding(world, 'blue', 'hut', { x: 10, z: 9 })
      ensureBuildingDamage(hut).state = 3
      hut.terrainState = { flooded: 0, delay: 1, reason, dirty: false }
      stepBuildingGroundResponse(world, hut)
      const waves = world.effects.filter(effect => effect.wave)
      assert.equal(waves.length, reason === 1 ? 1 : 0)
      if (reason !== 1) continue
      const [effect] = waves
      assert.equal(effect.x, hut.x)
      assert.equal(effect.z, hut.z)
      const wave = effect.wave
      assert.deepEqual(
        [wave.remaining, wave.radius, wave.maxRadius, wave.range, wave.spread,
          wave.horizontal, wave.vertical, wave.friendlyFire, wave.scatter],
        [3, 2, 5, 1280, 2, 140, 98, true, false],
      )
      assert.equal(emitBlastWave(world, hut, hut.team).range, special ? 512 : 1280)
    }
  }
})
