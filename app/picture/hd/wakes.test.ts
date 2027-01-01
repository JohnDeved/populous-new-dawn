import assert from 'node:assert/strict'
import { test } from 'node:test'
import { float, vec2, vec3, vec4 } from 'three/tsl'
import { BufferAttribute, InstancedBufferGeometry, type NodeMaterial } from 'three/webgpu'
import { MODEL } from '../objects.ts'
import type { Stage } from '../stage.ts'
import type { Air } from './moods.ts'
import { Wakes } from './wakes.ts'
import type { Water } from './water.ts'

const [VEHICLE, SAILS, FLIES] = [4, 0, 1]
const [CELL, LONG, WIDE] = [256, 400, 208]

/** A boat and a balloon that go this way, and what is drawn behind them. */
function wakeOf(x: number, y: number, dx: number, dy: number, camera: { x: number; y: number }) {
  const things = {
    count: 2,
    address: [0, 2],
    kind: [MODEL, MODEL],
    id: [1, 2],
    at: { class: 0, model: 1, state: 0 },
    shownTurn: 10,
    dx: [0, dx, dx],
    dy: [0, dy, dy],
    shownX: 0,
    shownY: 0,
    locate: () => Object.assign(things, { shownX: x, shownY: y }),
  }
  const cell = { x: Math.floor(camera.x / 512), y: Math.floor(camera.y / 512) }
  const stage = {
    things,
    game: {
      list: () => [{ flags: SAILS }, { flags: FLIES }],
      engine: { bytes: [VEHICLE, 0, VEHICLE, 1] },
    },
    view: { camera: { value: camera }, cell: { value: cell } },
  }
  const wakes = new Wakes(stage as unknown as Stage, {} as Water, {} as Air)
  wakes.look(1)
  const { data, count } = wakes as unknown as { data: Float32Array; count: number }
  const cells = Array.from({ length: count }, (_, i) => data.slice(i * 10, i * 10 + 10))
  return { cells, cell }
}

test('foam is painted on each cell that it touches, also across the edge of the map', () => {
  for (let angle = 0; angle < 6.3; angle += 0.37) {
    const [dx, dy] = [Math.cos(angle) * 90, Math.sin(angle) * 90]
    const camera = { x: 65300, y: 300 }
    const { cells, cell } = wakeOf(200, 65400, dx, dy, camera)
    const listed = new Set(cells.map(one => `${one[8]} ${one[9]}`))
    assert.equal(listed.size, cells.length, 'no cell twice')
    assert.ok(cells.length > 5 && cells.length <= 24, `${cells.length} cells`)
    const [middleX, middleY, alongX, alongY] = cells[0]!
    // Its front is at the boat, in camera units from the camera
    assert.ok(Math.abs(middleX! + alongX! - (200 + 65536 - 65300) / 2) < 0.01)
    assert.ok(Math.abs(middleY! + alongY! - (65400 - 65536 - 300) / 2) < 0.01)
    for (let along = -1; along <= 1; along += 0.05) {
      for (let aside = -1; aside <= 1; aside += 0.05) {
        const x = middleX! + alongX! * along - ((alongY! * WIDE) / LONG) * aside
        const y = middleY! + alongY! * along + ((alongX! * WIDE) / LONG) * aside
        const column = Math.floor(x / CELL + camera.x / 512) - cell.x
        const row = Math.floor(y / CELL + camera.y / 512) - cell.y
        assert.ok(listed.has(`${column} ${row}`), `${angle}: ${column} ${row}`)
      }
    }
  }
})

test('what stands still or flies leaves no foam', () => {
  const camera = { x: 1000, y: 1000 }
  assert.equal(wakeOf(1000, 1000, 2, 2, camera).cells.length, 0)
  const boat = wakeOf(1000, 1000, 60, 0, camera).cells
  assert.equal(new Set(boat.map(one => `${one[8]} ${one[9]}`)).size, boat.length, 'only the boat')
})

test('foam lies on the triangles of the land, with their depths', () => {
  const things = { count: 0, at: {}, shownTurn: 0 }
  const stage = {
    things,
    game: { list: () => [], engine: { bytes: [] } },
    view: { camera: vec2(0, 0) },
  }
  const air = { light: vec3(1), below: vec3(0), above: vec3(1), toSun: vec3(0, 1, 0) }
  const wakes = new Wakes(stage as unknown as Stage, {} as Water, air as unknown as Air)
  const land = new InstancedBufferGeometry()
  for (const name of ['position', 'first', 'second', 'third']) {
    land.setAttribute(name, new BufferAttribute(new Float32Array(18), 3))
  }
  const place = vec4(1, 2, 3, 1)
  wakes.paint(land, place, vec2(0, 0), float(1))
  const { geometry } = wakes.mesh
  const own = geometry.getAttribute('first')
  assert.equal((wakes.mesh.material as NodeMaterial).vertexNode, place)
  for (const name of Object.keys(land.attributes)) assert.ok(geometry.hasAttribute(name), name)
  // The second time only the shader is new
  wakes.paint(land, place, vec2(0, 0), float(1))
  assert.equal(geometry.getAttribute('first'), own)
})
