import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

const { createWorld, nativePosition, browserPosition } = await loadSceneFixture()
const { ObjectPanels } = await import('../app/object-panels.ts')
const { pointerDown } = await import('../app/scene-input-runtime.ts')
const { swampPanel } = await import('../app/swamp-panel.ts')
const { removeOwnedSwamp } = await import('../app/swamp-removal.ts')

function fixture(t) {
  const world = createWorld(14)
  Object.assign(world, { selected: [], mode: null, inputMask: 0, paused: false })
  const center = nativePosition(world, { x: 87, z: -33 })
  const add = tribe => {
    const f = {
      id: world.nextId++,
      kind: 'swamp',
      ...browserPosition(center),
      age: 0,
      duration: Infinity,
      swamp: { center, tribe, kills: 4, counter: 31, remaining: 31995, variant: 1 },
    }
    world.effects.push(f)
    return f
  }
  const trap = add(0)
  const element = () => ({
    children: [],
    classList: { add() {} },
    style: {},
    setAttribute(key, value) {
      this[key] = value
    },
    addEventListener() {},
    insertBefore(child) {
      this.children.push(child)
    },
    setPointerCapture() {},
    matches() {
      return false
    },
    contains() {
      return false
    },
    remove() {
      this.removed = true
    },
  })
  const before = globalThis.document
  globalThis.document = { createElement: element, querySelector: () => null, hidden: false }
  t.after(() => {
    globalThis.document = before
  })
  const sounds = []
  const scene = {
    world,
    overviewActive: false,
    renderer: { domElement: element() },
    dragActive: { value: false },
    container: element(),
    gameClock: { animationFrame: 0 },
    buildingPanels: new Map(),
    unitMeshes: new Map(),
    pickUnit: () => null,
    pickWorldObject: () => null,
    picking: { pick: () => null, pickPerson: () => null },
    pick: () => browserPosition(center),
    onSound: cue => sounds.push(cue),
    visible: () => true,
  }
  scene.objectPanels = new ObjectPanels(scene)
  const press = (options = {}) => {
    scene.pointerGesture = null
    pointerDown(scene, {
      currentTarget: scene.renderer.domElement,
      button: 2,
      buttons: 2,
      pointerId: 1,
      clientX: 40,
      clientY: 75,
      ...options,
    })
  }
  return { scene, world, trap, center, press, sounds, add, panels: scene.objectPanels }
}

test('ordinary right press inspects the newest owned trap without changing its lifetime or orders', t => {
  const { world, trap, press, sounds, add, panels, scene, center } = fixture(t)
  const newer = add(0)
  add(1)
  const before = structuredClone(newer.swamp),
    orders = structuredClone(world.buildingOrders)
  press()
  const p = panels.panels.get(newer.id)
  assert.deepEqual(
    [p.kind, p.offset, p.phase, p.hold, p.element.children.length],
    ['swamp', 0, -1, 16, 1]
  )
  assert.equal(panels.inspected, newer.id)
  assert.deepEqual(newer.swamp, before)
  assert.deepEqual(world.buildingOrders, orders)
  assert.deepEqual(sounds, [106])
  const marker = world.effects.at(-1)
  assert.deepEqual([marker.kind, marker.x, marker.z], ['orderMarker', trap.x, trap.z])
  assert.ok(world.secondaryEffects.reservations.includes('object-panel:' + newer.id))
  scene.gameClock.animationFrame += 8
  panels.update({ complete: false })
  assert.equal(p.phase, 1)
  assert.equal(removeOwnedSwamp(world, center), true)
  panels.update({ complete: false })
  assert.ok(p.element.removed)
  assert.equal(panels.panels.size, 0)
  assert.ok(!world.secondaryEffects.reservations.includes('object-panel:' + newer.id))
  assert.equal(trap.swamp.remaining, 31995)
})

test('the fallback keeps unsnapped cursor bytes, honors earlier hits and rejects unavailable traps', t => {
  const { world, trap, scene, center, press, panels, sounds } = fixture(t)
  for (const key of ['shiftKey', 'ctrlKey', 'metaKey', 'altKey']) press({ [key]: true })
  world.paused = true
  press()
  world.paused = false
  trap.swamp.tribe = 1
  press()
  trap.swamp.tribe = 0
  trap.duration = 0
  press()
  trap.duration = Infinity
  scene.picking.pick = () => 77
  press()
  scene.picking.pick = () => null
  const x = center.x & 0xfe00
  scene.pick = () => browserPosition({ ...center, x: x - 4 * 256 })
  press()
  assert.deepEqual(sounds, [])
  assert.equal(panels.panels.size, 0)
  scene.pick = () => browserPosition({ ...center, x: x - 3 * 256 })
  press()
  assert.equal(panels.inspected, trap.id)
})

test('same-class retirement and full panel capacity preserve the original marker attempt', t => {
  const { add, trap, panels, press, sounds } = fixture(t)
  press()
  const old = panels.panels.get(trap.id)
  const next = add(0)
  press()
  assert.equal(old.hold, 0)
  assert.equal(panels.inspected, next.id)
  for (let i = 0; i < 30; i++) panels.buildingRecords.set(300000 + i, {})
  const full = add(0)
  press()
  assert.equal(panels.panels.has(full.id), false)
  assert.deepEqual(sounds, [106, 106, 106])
})

test('capacity uses two rows of HFX81, a full tail and a faded mark per remaining use', () => {
  for (let kills = 0; kills <= 10; kills++) {
    const { events, width, height } = swampPanel(kills)
    assert.deepEqual([width, height], [96, 90])
    assert.equal(events.filter(e => e[0] === 'sprite' && e[1] === 81 && e[5]).length, 10 - kills)
    assert.equal(events.filter(e => e[0] === 'sprite' && e[1] === 81 && e[4] === -1).length, kills)
    assert.deepEqual(events.at(-1), ['sprite', 52, 39, 56, -1, false])
  }
})
