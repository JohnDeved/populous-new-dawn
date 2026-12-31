import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OrthographicCamera } from 'three/webgpu'
import type { Stage } from '../stage.ts'
import { Forces } from './forces.ts'

const [ID, AT] = [5, 64]

test('a Shaman who comes down pushes the grass away from her, once, and it swings back', () => {
  const memory = new DataView(new ArrayBuffer(16384))
  memory.setUint32(4 * ID, AT + 8192, true)
  const bytes = new Uint8Array(memory.buffer)
  bytes.set([1, 7], AT + 8192)
  const things = {
    at: { class: 0, model: 1, counter: 2 },
    shownTurn: 10,
    x: { [ID]: 512 * 50 },
    y: { [ID]: 512 * 40 },
    dx: { [ID]: 0 },
    dy: { [ID]: 0 },
    height: { [ID]: 0 },
  }
  const stage = {
    things,
    renderer: { setRenderTarget() {}, render() {} },
    ground: { part: { value: 0 }, heightAt: () => 0 },
    game: {
      list: () => [],
      engine: { bytes, data: memory },
      globals: { object_by_id: 0 },
      objects: 2000,
    },
    view: { cell: { value: { x: 48, y: 40 } } },
  }
  const forces = new Forces(stage as unknown as Stage)
  const lean = new Float64Array(2)
  // How the grass leans to the right, a cell at her right side
  const next = (height: number) => {
    things.shownTurn++
    things.height[ID] = height
    forces.draw(new OrthographicCamera())
    forces.leanAt(51, 40, lean)
    return lean[0]!
  }
  for (const height of [0, 0, 400, 800, 300]) assert.equal(next(height), 0)
  const leans = Array.from({ length: 30 }, () => next(0))
  assert.ok(Math.max(...leans) > 0.2, `${Math.max(...leans)}`)
  assert.ok(Math.min(...leans) < -0.03)
  assert.ok(leans.slice(-5).every(one => one === 0))
})

test('a balloon has one force, however long it stands there', () => {
  const memory = new DataView(new ArrayBuffer(16384))
  memory.setUint32(4 * ID, AT + 8192, true)
  const bytes = new Uint8Array(memory.buffer)
  const [VEHICLE, FLIES] = [4, 1]
  bytes.set([VEHICLE, 0], AT + 8192)
  const still = { [ID]: 0 }
  const things = {
    at: { class: 0, model: 1, counter: 2 },
    shownTurn: 10,
    x: { [ID]: 512 * 50 },
    y: { [ID]: 512 * 40 },
    dx: still,
    dy: still,
    height: still,
  }
  const stage = {
    things,
    renderer: { setRenderTarget() {}, render() {} },
    ground: { part: { value: 0 }, heightAt: () => 0 },
    game: {
      list: () => [{ flags: FLIES }],
      engine: { bytes, data: memory },
      globals: { object_by_id: 0 },
      objects: 2000,
    },
    view: { cell: { value: { x: 48, y: 40 } } },
  }
  const forces = new Forces(stage as unknown as Stage)
  const lean = new Float64Array(2)
  const after = (turns: number) => {
    for (let i = 0; i < turns; i++) {
      things.shownTurn++
      // The counter is a byte. Beside it stands the tribe
      bytes.set([things.shownTurn & 255, 1], AT + 8192 + 2)
      forces.draw(new OrthographicCamera())
    }
    return (forces as unknown as { used: number }).used
  }
  assert.equal(after(3), 1)
  assert.equal(after(1200), 1)
  forces.leanAt(51, 40, lean)
  assert.ok(Math.abs(lean[0]!) < 1)
})
