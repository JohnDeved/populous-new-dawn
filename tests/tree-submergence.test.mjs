import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import mission from '../app/level-fourteen.ts'
import { createWorld, effect, tick } from '../app/model.ts'
import { createEarthquake } from '../app/earthquake.ts'
import { createLandBridge } from '../app/land-bridge.ts'
import { liveCommandContext } from '../app/live-command.ts'
import { createGameStore } from '../app/game-store.ts'
import { nativePosition, notifyHeightChanges } from '../app/world-terrain-runtime.ts'
import {
  createNativeTerrain,
  processTerrain,
  queueTerrain,
  terrainPointHeight,
} from '../app/native-terrain.ts'
import {
  createTreeSubmergence,
  stepModel3Submergence,
  validTreeSubmergence,
} from '../app/tree-submergence.ts'

const rawFile = process.env.PND_SUBMERGED_TREE_TRACE
const raw = rawFile && JSON.parse(readFileSync(rawFile, 'utf8'))
if (raw)
  assert.equal(
    raw.executableSha256,
    '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
  )
const point = { x: 25344, y: 15104 }
const tile = (point.y >> 9) * 128 + (point.x >> 9)
const packed = (point.y & 0xfe00) | ((point.x >> 8) & 254)
const textures = { surface: () => {}, globe: () => {} }
function refresh(land) {
  queueTerrain(land, packed, 4, 1, textures)
  processTerrain(land, textures)
}
function edit(land, height) {
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++)
      land.heights[(((tile >> 7) + dy) & 127) * 128 + (((tile & 127) + dx) & 127)] = height
  refresh(land)
}
function setup() {
  const land = createNativeTerrain(new Int16Array(16384))
  for (const [x, y, h] of mission.heights) land.heights[y * 128 + x] = h
  refresh(land)
  const tree = createTreeSubmergence(terrainPointHeight(land, point))
  assert.deepEqual(tree, { state: 1, h: 23, dirty: false, tilt: 0, roll: 0 })
  return { land, tree }
}

// The SHA-256 covers ordered [state, height, dirty, tilt, roll, retired] samples
// from the original dispatcher for this exact Mission 14 constructor/terrain.
const dryDigest = 'ff48e21cc1131b66568d5c52bcc30e2873181b6d1291891e2f6c262bd4eadba8'
const cases = [
  ['dry', 2, dryDigest],
  ['dry-dirty', 2, dryDigest],
  ['wet-no-dirty', 2, dryDigest],
  ['wet-dirty', 33, '9fdd877135b71597171494a53db6df370a937c2378a7f9b698a9902c340ab0ee'],
  ['raised', 6, '4e22f24570e5d67994a51ec278387e43a74dbb4efb678d34211abcc90d436b85'],
]
for (const [name, visits, digest] of cases) {
  test('model-3 original scenery visits: ' + name, () => {
    const { land, tree } = setup()
    const original = raw?.cases.find(c => c.name === name)
    const hash = createHash('sha256')
    if (name.startsWith('wet') || name === 'raised') edit(land, 0)
    tree.dirty = ['dry-dirty', 'wet-dirty', 'raised'].includes(name)
    if (raw) assert.equal(original.visits.length, visits)
    for (let i = 0; i < visits; i++) {
      if (name === 'raised' && i === 4) {
        edit(land, 96)
        tree.dirty = true
      }
      const retired = stepModel3Submergence(land, point, tree)
      const sample = [tree.state, tree.h, tree.dirty, tree.tilt, tree.roll, retired]
      if (original) {
        const v = original.visits[i].unit
        assert.deepEqual(
          sample,
          [v.state, v.h, !!(v.flags2 & 4), v.tilt, v.roll, v.unitClass === 0],
          name + ' ' + (i + 1)
        )
      }
      hash.update(JSON.stringify(sample) + '\n')
    }
    assert.equal(hash.digest('hex'), digest)
  })
}

test('zero stored height triggers a dry tree support check without a new notification', () => {
  const { land, tree } = setup()
  edit(land, 0)
  tree.h = 0
  assert.equal(stepModel3Submergence(land, point, tree), false)
  assert.equal(tree.state, 2)
  assert.equal(tree.h, 0)
  assert.equal(tree.dirty, false)
})

test('model-3 saved rotations and dry pre-feature records accept only the native field domain', () => {
  const { tree } = setup()
  const intact = { model: 3, logs: 4 }
  assert.equal(validTreeSubmergence(intact), true)
  assert.equal(
    validTreeSubmergence({ ...intact, submergence: { ...tree, state: 2, h: -496, tilt: 1552 } }),
    true
  )
  for (const bad of [
    null,
    { ...tree, state: 3 },
    { ...tree, h: 32768 },
    { ...tree, roll: 700 },
    { ...tree, dirty: 1 },
  ])
    assert.equal(validTreeSubmergence({ ...intact, submergence: bad }), false)
  for (const owner of [{ model: 11 }, { logs: 0 }, { burn: {} }])
    assert.equal(validTreeSubmergence({ ...intact, ...owner, submergence: tree }), false)
})

test('destructive Earthquake visits trees by allocation order and retires their timber and shadows', () => {
  const world = createWorld(14)
  tick(world, 1 / 12)
  const older = world.trees.find(t => t.authoredSlot === 44)
  const standing = { ...older.submergence }
  assert.deepEqual(standing, createTreeSubmergence(23))
  const quake = effect(world, 'earthquake', older)
  quake.duration = Infinity
  quake.earthquake = {
    ...createEarthquake(nativePosition(world, older), 0, world),
    remaining: 61,
    orientation: 2,
  }
  const younger = {
    ...structuredClone(older),
    id: world.nextId++,
    authoredSlot: null,
    sceneryBirth: 'replant',
  }
  world.trees.push(younger)
  const visit = () => tick(world, 1 / 12)
  visit()
  assert.deepEqual(older.submergence, { ...standing, h: 0 })
  assert.deepEqual(younger.submergence, { ...standing, dirty: true })
  const neighbor = world.trees.find(t => t.id === 72)
  for (let n = 0; n < 32; n++) {
    visit()
    for (const tree of [older, younger]) {
      assert.equal(tree.submergence.h, 0 - 16 * n)
      assert.equal(tree.submergence.state, 2)
      assert.equal(tree.logs, 4)
      assert.equal(liveCommandContext(world, tree)?.tree, tree)
      assert.ok(world.sceneryShadows.has(tree.id))
    }
    assert.ok(world.trees.includes(neighbor))
    assert.equal(neighbor.logs, 4)
  }
  visit()
  for (const retired of [older, younger]) {
    assert.equal(world.trees.includes(retired), false)
    assert.equal(liveCommandContext(world, retired), null)
    assert.equal(world.sceneryShadows.has(retired.id), false)
  }
  assert.equal(
    world.replants.some(p => p.model === 3 && p.x === point.x && p.y === point.y),
    false
  )
})

test('a remote low-ten-bit building reference cannot notify an unrelated tree', () => {
  const world = createWorld(14)
  tick(world, 1 / 12)
  const tree = world.trees.find(t => t.id === 43)
  world.land.buildingIds[0] = tree.id
  notifyHeightChanges(world, [{ cell: 0, radius: 0 }])
  assert.equal(tree.submergence.dirty, false)
  notifyHeightChanges(world, [{ cell: packed, radius: 0 }])
  assert.equal(tree.submergence.dirty, true)
})

test('a tree between a younger Earthquake and an older Land Bridge visits before the bridge flush', () => {
  const world = createWorld(14)
  tick(world, 1 / 12)
  const source = world.trees.find(t => t.id === 43)
  const bridge = effect(world, 'bridge', { x: -8, z: -8 })
  bridge.bridge = createLandBridge({ x: 0, y: 0 }, { x: 1024, y: 0 })
  bridge.duration = Infinity
  tick(world, 1 / 12)
  assert.equal(bridge.bridge.turn, 1)
  const tree = {
    ...structuredClone(source),
    id: world.nextId++,
    authoredSlot: null,
    sceneryBirth: 'replant',
  }
  world.trees.push(tree)
  const quake = effect(world, 'earthquake', tree)
  quake.earthquake = {
    ...createEarthquake(nativePosition(world, tree), 0, world),
    remaining: 61,
    orientation: 2,
  }
  quake.duration = Infinity
  assert.ok(bridge.id < tree.id && tree.id < quake.id)
  const oldHeight = world.land.heights[0]
  tick(world, 1 / 12)
  assert.equal(bridge.bridge.turn, 2)
  assert.notEqual(world.land.heights[0], oldHeight)
  assert.deepEqual(tree.submergence, { state: 1, h: 0, dirty: false, tilt: 0, roll: 0 })
  tick(world, 1 / 12)
  assert.deepEqual(tree.submergence, { state: 2, h: 0, dirty: false, tilt: 0, roll: 0 })
})

test('current saves initialize an older tree record and preserve the last valid checkpoint on rejection', async () => {
  const store = createGameStore()
  store.startMission(14)
  const tree = () => store.getWorld().trees.find(t => t.id === 43)
  assert.equal(tree().submergence, undefined)
  await store.saveCheckpoint()
  assert.equal(store.loadCheckpoint(), true)
  assert.equal(tree().submergence, undefined)
  tick(store.getWorld(), 1 / 12)
  assert.deepEqual(tree().submergence, createTreeSubmergence(23))
  await store.saveCheckpoint()
  tree().submergence.roll = 999
  await assert.rejects(store.saveCheckpoint(), /incompatible/i)
  assert.equal(store.loadCheckpoint(), true)
  assert.deepEqual(tree().submergence, createTreeSubmergence(23))
})
