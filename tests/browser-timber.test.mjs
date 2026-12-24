import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { advanceGame } from '../app/game-clock.ts'
import { addUnit, command, tick } from '../app/model.ts'
import { resumeUntilTimberInterruption, timberBrowserOptions } from '../scripts/browser-timber.mjs'
import { createStartedWorld, retainFixtureUnits } from './level-start-fixture.mjs'

function arm(scene, id) {
  // Match page.evaluate serialization. No access to imports or test closures.
  runInNewContext(`(${resumeUntilTimberInterruption})(id)`, { window: { testScene: scene }, id })
}

test('a catch-up frame stops on the real combat order and exactly four turns later', () => {
  const world = createStartedWorld()
  retainFixtureUnits(world, () => false)
  world.buildings = []
  world.trees = []
  world.terrain.fill(3)
  world.terrainVersion++
  world.manaWorld.gameFlags = 32
  world.levelFlags2 = 0
  const brave = addUnit(world, 'blue', 'brave', { x: -12, z: 8 })
  const tree = { id: world.nextId++, x: -6, z: 14, model: 1, logs: 4 }
  world.trees.push(tree)
  world.selected = [brave.id]
  assert.equal(command(world, tree), true)
  for (let i = 0; i < 200 && !brave.harvest; i++) tick(world, 1 / 12)
  assert.ok(brave.harvest)
  assert.equal(brave.native.immediateCommand, 0)
  addUnit(world, 'red', 'shaman', { x: brave.x + 2.5, z: brave.z })
  addUnit(world, 'red', 'brave', { x: 20, z: 20 })
  world.turn = ((world.turn + 4) & ~3) - 1
  world.speed = 0
  const start = world.turn
  const seen = []
  const afterTurn = () => seen.push([world.turn, brave.native?.immediateCommand])
  const gameClock = { animationTime: 0, animationFrame: 0, afterTurn }
  arm({ world, gameClock }, brave.id)

  // At double speed this one frame can normally consume nine turns.
  advanceGame(world, gameClock, 0.375)
  const order = brave.native.immediateCommand
  assert.ok(order > 0)
  assert.deepEqual(seen, [[start + 1, order]])
  assert.equal(world.speed, 0)
  assert.equal(brave.harvest, undefined)
  assert.equal(brave.tree, tree.id)
  advanceGame(world, gameClock, 0.375)
  assert.equal(world.turn, start + 1)

  world.speed = 2
  advanceGame(world, gameClock, 0.375)
  assert.equal(world.turn, start + 5)
  assert.equal(world.speed, 0)
  assert.equal(brave.harvest, undefined)
  assert.equal(brave.tree, tree.id)
  assert.equal(brave.cargo, 0)
  assert.equal(tree.logs, 4)
  assert.equal(gameClock.afterTurn, afterTurn)
  assert.deepEqual(
    seen.map(([turn]) => turn - start),
    [1, 2, 3, 4, 5]
  )
})

test('the interruption ignores other units and the previous observer runs first', () => {
  const follower = { id: 2, native: { immediateCommand: 0 } }
  const world = { turn: 0, speed: 0, units: [{ id: 1, native: { immediateCommand: 7 } }, follower] }
  const gameClock = {
    afterTurn() {
      if (++world.turn === 3) follower.native.immediateCommand = 12
    },
  }
  arm({ world, gameClock }, follower.id)
  for (let turn = 1; turn <= 3; turn++) {
    gameClock.afterTurn()
    assert.equal(world.speed, turn < 3 ? 2 : 0)
  }
  assert.equal(world.turn, 3)
})

test('both shells retain the sandbox and only enable the debugging pipe', () => {
  const bundled = timberBrowserOptions()
  assert.equal(bundled.headless, true)
  assert.equal(bundled.chromiumSandbox, true)
  assert.equal(bundled.ignoreDefaultArgs, true)
  assert.deepEqual(bundled.args, ['--remote-debugging-pipe'])
  assert.equal(bundled.executablePath, undefined)
  const { executablePath, ...explicit } = timberBrowserOptions('/opt/chrome-headless-shell')
  assert.ok(executablePath.endsWith('chrome-headless-shell'))
  assert.deepEqual(explicit, bundled)
})
