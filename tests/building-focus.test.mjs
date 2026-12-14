import assert from 'node:assert/strict'
import test from 'node:test'
import { focusBuildingControl } from '../app/building-focus.ts'
import { browserPosition } from '../app/world-coordinates.ts'
import {
  allocateSecondaryEffect,
  createSecondaryEffects,
  releaseSecondaryEffect,
} from '../app/secondary-effects.ts'

function hut(id, x = 1024 * id + 256, y = 2048 * id + 256) {
  return {
    id,
    ...browserPosition({ x, y }),
    kind: 'hut',
    level: Math.min(id, 3),
    team: 'blue',
    hp: 100,
  }
}

function setup(buildings = []) {
  const events = []
  const scene = {
    buildingFocus: {},
    cameraPosition: { x: 256, y: 256 },
    world: { buildings, unlockedGuardPost: true, secondaryEffects: createSecondaryEffects() },
    focus({ x, z }, options) {
      assert.deepEqual(options, { animate: true })
      events.push({ x, z })
    },
    objectPanels: { inspectBuilding: (id, source) => events.push([id, source]) },
  }
  const press = kind => {
    events.length = 0
    focusBuildingControl(scene, kind)
    return [...events]
  }
  return { scene, press }
}

test('an unavailable Hut cannot focus even when a player building exists', () => {
  const { scene, press } = setup([hut(1)])
  scene.world.unlockedHut = false
  assert.deepEqual(press('hut'), [])
  assert.deepEqual(scene.buildingFocus, {})
  scene.world.unlockedHut = true
  assert.equal(press('hut').length, 2)
})

test('Hut starts nearest and follows the tribe list across camera moves and removal', () => {
  const targets = [hut(3), hut(2), hut(1)]
  const { scene, press } = setup(targets)
  function check(id) {
    const { x, z } = hut(id)
    assert.deepEqual(press('hut'), [{ x, z }, [id, 'explicit']])
  }
  check(1)
  scene.cameraPosition = { x: 2304, y: 4352 }
  check(3)
  check(2)
  check(1)
  targets.pop()
  check(2)
  targets[1].hp = 0
  check(3)
  targets[0].team = 'red'
  assert.deepEqual(press('hut'), [])
})

test('Hut ignores plans, other models and enemies, retains class-2 construction and uses truncated toroidal distance', () => {
  const { press } = setup([
    { ...hut(1, 256, 256), preparation: {} },
    { ...hut(2, 256, 256), kind: 'tower' },
    { ...hut(3, 256, 256), team: 'red' },
    hut(4, 768, 256),
    { ...hut(5, 65535, 256), progress: 0.3 },
  ])
  assert.deepEqual(press('hut')[1], [5, 'explicit'])
  const tie = setup([hut(1, 1280, 257), hut(2, 1280, 256)])
  assert.deepEqual(tie.press('hut')[1], [1, 'explicit'])
})

test('seven other buildings have separate cursors and reacquire from live matching buildings', () => {
  const kinds = ['tower', 'camp', 'temple', 'spyHut', 'firewarriorHut', 'boatHouse', 'balloonHut']
  const { scene, press } = setup()
  const { world } = scene
  for (const [i, kind] of kinds.entries()) {
    const field = `unlocked${kind[0].toUpperCase()}${kind.slice(1)}`
    world[field] = true
    assert.deepEqual(press(kind), [])
    for (const j of [1, 2, 3]) {
      world.buildings.unshift({ ...hut(j), kind, id: 10 * (i + 1) + j })
    }
    world.buildings.unshift(
      { ...hut(101 + i, 256, 256), kind, preparation: {} },
      { ...hut(201 + i, 256, 256), kind, team: 'red' },
      { ...hut(301 + i, 256, 256), kind, hp: 0 }
    )
    world[field] = false
    assert.deepEqual(press(kind), [])
    world[field] = true
  }
  for (const target of [1, 3, 2, 1]) {
    for (const [i, kind] of kinds.entries()) {
      const id = 10 * (i + 1) + target
      assert.deepEqual(press(kind)[1], [id, 'explicit'])
      assert.equal(scene.buildingFocus[kind], id)
    }
  }
  world.buildings = world.buildings.filter(b => b.id !== 11)
  scene.cameraPosition = { x: 2304, y: 4352 }
  assert.deepEqual(press('tower')[1], [12, 'explicit'])
})

test('Guard Post uses list order, age only on acquisition, and serials across slot reuse', () => {
  const { scene, press } = setup([hut(1), hut(2)])
  const pool = scene.world.secondaryEffects
  const post = (x, age) =>
    allocateSecondaryEffect(pool, {
      kind: 'guardPost',
      age,
      position: { x, y: 256, h: 0 },
      counter: 0,
      cell: (x >> 8) & 254,
    })
  const check = x => assert.deepEqual(press('guardPost'), [browserPosition({ x, y: 256 })])
  assert.deepEqual(press('guardPost'), [])
  const first = post(256, 0)
  assert.deepEqual(press('guardPost'), [])
  pool.slots[first].age = 1
  const second = post(2304, 2)
  allocateSecondaryEffect(pool, { kind: 'orderMarker', effect: 77, counter: 0 })
  post(3328, 0)
  assert.deepEqual(press('hut')[1], [1, 'explicit'])
  check(2304)
  check(256)
  assert.deepEqual(press('hut')[1], [2, 'explicit'])
  check(3328)
  check(2304)
  releaseSecondaryEffect(pool, second)
  assert.equal(post(4864, 3), second)
  check(4864)
})

test('Locked, transitioning and masked controls never move the camera or advance the cursors', () => {
  const { scene, press } = setup([hut(1)])
  scene.world.unlockedGuardPost = false
  allocateSecondaryEffect(scene.world.secondaryEffects, {
    kind: 'guardPost',
    age: 1,
    position: { x: 256, y: 256, h: 0 },
    counter: 0,
    cell: 0,
  })
  assert.deepEqual(press('guardPost'), [])
  scene.world.unlockedGuardPost = true
  for (const mask of [true, false]) {
    scene.world.inputMask = mask
    scene.overviewStage = !mask
    assert.deepEqual(press('hut'), [])
    assert.deepEqual(press('guardPost'), [])
  }
  assert.deepEqual(scene.buildingFocus, {})
})
