import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

const { createWorld, command, tick } = await loadSceneFixture()
const { GlobeRenderer } = await import('../app/globe-renderer.ts')
const { createGameStore } = await import('../app/game-store.ts')

test('0041eb6e paints HFX 59 last, bottom centered, on local fight phase even in fog', () => {
  const w = createWorld(23)
  w.buildings = []
  w.units = []
  w.trees = []
  w.shrines = []
  w.land.flags.fill(0)
  w.manaWorld.levelFlags |= 4
  w.turn = 8
  const battle = { id: 1, members: [2, 3], x: -8, z: -8, angle: 0 }
  w.fights = [battle]
  const calls = []
  const ctx = {
    clearRect() {},
    drawImage(image, ...a) {
      assert.equal(image, renderer.icons)
      calls.push(a)
    },
  }
  const renderer = {
    canvas: { getContext: () => ctx },
    buildingIcons: new Set(),
    icons: { complete: true, naturalWidth: 1 },
    drawEffects() {
      calls.push('effects')
    },
    markers: { material: { map: {} } },
  }
  function draw(x = 0) {
    calls.length = 0
    GlobeRenderer.prototype.drawMarkers.call(renderer, { x, y: 0, width: 640, height: 480 }, w, {
      palette: new Uint8Array(1024),
    })
    return calls
  }
  const shown = ['effects', [93, 375, 19, 14, 311, 226, 19, 14]]
  const hidden = ['effects']
  assert.deepEqual(draw(), hidden)
  for (let i = 0; i < 256; i++) {
    battle.markerCounter = i
    assert.deepEqual(draw(), i & 4 ? shown : hidden)
  }
  assert.deepEqual(draw(32768), hidden)
  battle.encounter = [2, 3]
  assert.deepEqual(draw(), hidden)
  delete battle.encounter
  renderer.icons.complete = false
  assert.deepEqual(draw(), hidden)
  renderer.icons.complete = true
  w.fights = []
  assert.deepEqual(draw(), hidden)
})

test('Mission 23 movement starts a regular fight, persists local blink timing and retires it', async () => {
  let saved,
    writes = 0
  const io = {
    read: async () => ({ checkpoint: saved, completed: [] }),
    write: async (key, value) => {
      assert.equal(key, 'latest')
      saved = value
      writes++
      return true
    },
  }
  const store = createGameStore(io)
  store.startMission(23)
  const w = store.getWorld()
  const step = w => tick(w, 1 / 12)
  for (let i = 0; i < 122; i++) step(w)
  assert.equal(w.units.find(u => u.id === 216).kind, 'brave')
  w.selected = [216]
  assert.equal(command(w, { x: 69, z: -9 }), true)
  const regular = w => w.fights.find(b => !b.encounter && b.members.includes(216))
  for (let i = 0; i < 1200 && !regular(w); i++) step(w)
  const fight = regular(w)
  assert.ok(fight)
  assert.equal(fight.markerCounter, 1)
  for (let i = 2; i <= 5; i++) {
    step(w)
    assert.equal(fight.markerCounter, i)
  }
  assert.equal(await store.saveCheckpoint(), true)
  const fresh = createGameStore(io)
  assert.equal(await fresh.restoreCheckpoint(), true)
  assert.equal(fresh.loadCheckpoint(), true)
  const loaded = fresh.getWorld()
  for (let i = 5; i <= 13; i++) {
    assert.equal(regular(w).markerCounter, i)
    assert.equal(regular(loaded).markerCounter, i)
    step(w)
    step(loaded)
  }
  for (let i = 0; i < 400 && regular(loaded); i++) step(loaded)
  assert.equal(regular(loaded), undefined)
  fresh.restart()
  assert.deepEqual(fresh.getWorld().fights, [])
  for (const invalid of [-1, 256, 1.5, null, '4']) {
    regular(saved.world).markerCounter = invalid
    const reader = createGameStore(io)
    assert.equal(await reader.restoreCheckpoint(), false)
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(regular(saved.world).markerCounter, invalid)
    assert.equal(writes, 1)
  }
})
