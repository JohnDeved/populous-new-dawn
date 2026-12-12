import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
import units from '../app/original-units.json' with { type: 'json' }

await loadSceneFixture()
const { ObjectPanels } = await import('../app/object-panels.ts')
const { createGameStore } = await import('../app/game-store.ts')
const { personPanelOffset } = await import('../app/person-panel.ts')

const indexOf = source => units.frames.findIndex(frame => frame.source === source)

test('person anchors use the first eligible layer before scaling', () => {
  const frame = units.frames[indexOf(2554)]
  assert.equal(frame.nativeHeight, 33)
  assert.equal(frame.layers[0].flags, 516)
  assert.equal(units.pieces[frame.layers[0].piece].h, 4)
  assert.equal(personPanelOffset(indexOf(2554)), 248)
  assert.equal(personPanelOffset(indexOf(2544)), 264)
  assert.equal(personPanelOffset(indexOf(3933)), 208)
  assert.equal(personPanelOffset(indexOf(3934)), 216)
  assert.equal(personPanelOffset(undefined), 0)
})

test('Mission 2 panel captures the displayed frame on opening and rejects an enemy', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const createElement = () => ({ setAttribute() {}, addEventListener() {}, insertBefore() {} })
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement } })
  t.after(() =>
    previous ? Object.defineProperty(globalThis, 'document', previous) : delete globalThis.document
  )
  const store = createGameStore()
  store.startMission(2)
  const world = store.getWorld()
  const shaman = world.units.find(u => u.id === 54)
  assert.equal(shaman.kind, 'shaman')
  assert.equal(shaman.team, 'blue')
  const userData = { frame: indexOf(2554), nativeFrameHeight: 33, frameHeight: 66 }
  const scene = {
    world,
    unitMeshes: new Map([[54, { userData }]]),
    gameClock: { animationFrame: 0 },
    container: { insertBefore() {} },
  }
  const panels = new ObjectPanels(scene)
  scene.objectPanels = panels
  panels.open(54)
  const panel = panels.panels.get(54)
  assert.equal(panel.kind, 'person')
  assert.equal(panel.offset, 248)
  userData.frame = indexOf(3934)
  panels.open(54)
  assert.equal(panels.panels.get(54), panel)
  assert.equal(panel.offset, 248)
  assert.equal(world.units.find(u => u.id === 20).team, 'green')
  panels.open(20)
  assert.equal(panels.panels.has(20), false)
})
