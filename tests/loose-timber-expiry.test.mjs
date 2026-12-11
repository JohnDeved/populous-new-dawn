import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { command, selectUnit, tick } from '../app/model.ts'
import { liveCommandContext } from '../app/live-command.ts'
import { looseWoodInCell } from '../app/hut-upgrade.ts'
import { nativePosition, supportsFollower } from '../app/world-terrain-runtime.ts'

const visit = world => tick(world, 1 / 12)

function advanceTo(world, turn) {
  const visits = turn - world.turn
  assert.ok(visits >= 0)
  for (let i = 0; i < visits; i++) visit(world)
  assert.equal(world.turn, turn)
}

function harvest(world, brave, tree) {
  const known = new Set(world.trees.map(item => item.id))
  selectUnit(world, brave.id, false)
  assert.equal(command(world, tree), true)
  for (let i = 0; i < 180; i++) {
    visit(world)
    const log = world.trees.find(
      item => !known.has(item.id) && item.model === 11 && item.x === tree.x && item.z === tree.z
    )
    if (log) return log
  }
  assert.fail('The Brave did not drop his harvested timber')
}

function woodAt(world, point) {
  return looseWoodInCell(
    nativePosition(world, point),
    world.trees.map(tree => ({
      ...nativePosition(world, tree),
      model: tree.model,
      wood: Math.round(tree.logs * 100),
    }))
  )
}

test('ordinary Mission 1 timber expires on scenery visit 10,800 and preserves younger wood across Load', async () => {
  let saved
  const io = {
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    write: async (_, value) => {
      saved = value
      return true
    },
  }
  const store = createGameStore(io)
  const world = store.getWorld()
  advanceTo(world, 96)
  const brave = world.units.find(unit => unit.team === 'blue' && unit.kind === 'brave')
  const tree = world.trees.find(item => item.x === 3 && item.z === 25 && item.model === 1)
  const first = harvest(world, brave, tree)
  const birth = world.turn
  assert.ok(supportsFollower(world, first))
  advanceTo(world, birth + 10645)
  const younger = harvest(world, brave, tree)
  advanceTo(world, birth + 10799)
  selectUnit(world, brave.id, false)
  assert.equal(world.status, 'playing')
  assert.equal(first.logs, 1)
  assert.equal(younger.logs, 1)
  assert.equal(liveCommandContext(world, first)?.model, 7)
  const before = woodAt(world, first)
  assert.ok(before >= 200)
  assert.equal(await store.saveCheckpoint(), true)
  const reopened = createGameStore(io)
  assert.equal(await reopened.restoreCheckpoint(), true)
  assert.equal(reopened.loadCheckpoint(), true)
  const pending = createGameStore(io)
  assert.equal(await pending.restoreCheckpoint(), true)
  assert.equal(pending.loadCheckpoint(), true)
  const inFlight = pending.getWorld()
  assert.equal(command(inFlight, first), true)
  const collector = inFlight.units.find(unit => unit.id === brave.id)
  assert.equal(collector.tree, first.id)
  visit(inFlight)
  assert.notEqual(collector.tree, first.id, 'release a target that expires during approach')
  assert.equal(collector.cargo, 0)
  for (const run of [world, reopened.getWorld()]) {
    for (const age of [10800, 10801]) {
      visit(run)
      assert.equal(run.turn - birth, age)
      assert.ok(supportsFollower(run, first))
      assert.equal(
        run.trees.some(item => item.id === first.id),
        false,
        'retire the log from the live scenery roster'
      )
      assert.equal(liveCommandContext(run, first), null, 'the expired ID cannot be harvested')
      assert.equal(run.trees.find(item => item.id === younger.id).logs, 1)
      assert.equal(woodAt(run, first), before - 100)
      assert.ok(run.trees.find(item => item.id === tree.id).logs > 0)
    }
    assert.equal(command(run, first), false)
    assert.equal(command(run, younger), true)
    const actor = run.units.find(unit => unit.id === brave.id)
    for (let i = 0; i < 60 && !actor.cargo; i++) visit(run)
    assert.equal(actor.cargo, 1)
    assert.equal(run.trees.some(item => item.id === younger.id), false)
    assert.equal(liveCommandContext(run, younger), null)
  }
})

test('Load accepts a newly dropped log and rejects incompatible ages without changing the saved checkpoint', async () => {
  let saved,
    writes = 0
  const io = {
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    write: async (_, value) => {
      saved = value
      writes++
      return true
    },
  }
  const store = createGameStore(io)
  const world = store.getWorld()
  advanceTo(world, 96)
  const log = harvest(
    world,
    world.units.find(u => u.team === 'blue' && u.kind === 'brave'),
    world.trees.find(t => t.x === 3 && t.z === 25)
  )
  assert.equal(await store.saveCheckpoint(), true)
  const fresh = createGameStore(io)
  assert.equal(await fresh.restoreCheckpoint(), true)
  assert.equal(fresh.loadCheckpoint(), true)
  visit(fresh.getWorld())
  assert.equal(fresh.getWorld().trees.find(t => t.id === log.id).timberAge, 1)

  visit(world)
  assert.equal(await store.saveCheckpoint(), true)
  const row = saved.world.trees.find(t => t.id === log.id)
  for (const invalid of [-1, 1.5, 10800, 256, undefined]) {
    if (invalid === undefined) delete row.timberAge // Old save retained only the wrapping byte.
    else row.timberAge = invalid
    const reader = createGameStore(io)
    assert.equal(await reader.restoreCheckpoint(), false)
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.equal(row.timberAge, invalid)
    assert.equal(writes, 2)
  }
  fresh.restart()
  assert.equal(
    fresh.getWorld().trees.some(t => t.model === 11),
    false
  )
})
