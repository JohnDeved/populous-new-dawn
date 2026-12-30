import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OrthographicCamera } from 'three/webgpu'
import { PERSON } from '../objects.ts'
import type { Stage } from '../stage.ts'
import { Trails } from './trails.ts'

test('grass parts where a person is drawn in each picture, not where he is after the turn', () => {
  const [size, way] = [512, 48]
  const things = {
    count: 1,
    address: [0],
    id: [1],
    kind: [PERSON],
    at: { class: 0 },
    shownTurn: 10,
    x: [0, 20000],
    y: [0, 9000],
    dx: [0, way],
    dy: [0, 0],
    height: [0, 0],
  }
  let drawn = 0
  const stage = {
    things,
    renderer: { setRenderTarget() {}, render: () => void drawn++ },
    ground: { part: { value: 0 }, heightAt: () => 0 },
    game: { engine: { bytes: [1] } },
  }
  const trails = new Trails(stage as unknown as Stage)
  const camera = new OrthographicCamera()
  for (let turn = 10; turn < 13; turn++) {
    things.shownTurn = turn
    things.x[1] = 20000 + (turn - 10) * way
    // Five pictures for each turn, as at 60 in a second
    for (let i = 0; i < 5; i++) {
      stage.ground.part.value = (i + 0.5) / 5
      trails.draw(camera)
      const shown = things.x[1] + way * (stage.ground.part.value - 1)
      assert.ok(Math.abs(trails['data'][2]! * size - shown) < 0.01)
    }
  }
  // In a pause the same picture stays
  const before = drawn
  trails.draw(camera)
  assert.equal(drawn, before)
})
